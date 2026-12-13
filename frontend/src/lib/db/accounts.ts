/*
 * New accounts waiting for staff (Admin → Residents → New accounts).
 * A person signs up with their name, email, mobile, address and a photo of a valid ID.
 * Staff compare it with the resident records, then link the account to a record
 * (or create one), or say why they couldn't verify it.
 * Database rules: supabase/migrations/002_signup_fields.sql and 003_account_review.sql.
 */
import { supabase } from '../supabase';
import { normalizeMobile } from '../phone';
import { friendlyDbError } from './publicData';
import type { Resident } from '../../types';

export interface PendingAccount {
  id: string;
  name: string;
  email: string;
  mobile: string;
  address: string;
  createdAt: string;
}

export interface ResidentMatch {
  id: string;
  residentNumber: string;
  name: string;
  birthDate: string;
  address: string;
  purok: string;
  contactNumber: string;
  /** Plain reasons it might be the same person, strongest first. */
  reasons: string[];
  /** Already linked to another account. */
  linked: boolean;
}

/** The details staff fill in when no resident record exists yet. */
export type NewResident = Pick<
  Resident,
  'firstName' | 'middleName' | 'lastName' | 'birthDate' | 'gender' | 'civilStatus' | 'address' | 'purok' | 'contactNumber' | 'email'
>;

type ProfileRow = { id: string; full_name: string; email: string | null; mobile: string; address: string; created_at: string };

export const fromProfile = (p: ProfileRow): PendingAccount => ({
  id: p.id,
  name: p.full_name,
  email: p.email ?? '',
  mobile: p.mobile,
  address: p.address,
  createdAt: p.created_at,
});

const db = () => {
  if (!supabase) throw new Error('Not connected to the database.');
  return supabase;
};

const fail = (message: string): never => {
  throw new Error(friendlyDbError(message));
};

export type AccountStatus = 'pending' | 'rejected' | 'verified';

/** A resident's account as staff see it on Admin → Accounts. */
export interface AccountRecord extends PendingAccount {
  status: AccountStatus;
  rejectionReason?: string;
  verifiedAt?: string;
  /** The resident record it is linked to. */
  residentNumber?: string;
}

type AccountRow = ProfileRow & {
  verification_status: AccountStatus;
  rejection_reason: string | null;
  verified_at: string | null;
  resident: { resident_number: string } | null;
};

export const fromAccount = (p: AccountRow): AccountRecord => ({
  ...fromProfile(p),
  status: p.verification_status,
  rejectionReason: p.rejection_reason ?? undefined,
  verifiedAt: p.verified_at ?? undefined,
  residentNumber: p.resident?.resident_number,
});

const ACCOUNT_COLUMNS =
  'id, full_name, email, mobile, address, created_at, verification_status, rejection_reason, verified_at, resident:residents(resident_number)';

/**
 * Everyone waiting or not verified (staff work through these, so the lists stay short),
 * and how many accounts are verified in all. Verified accounts themselves are searched
 * page by page with searchVerified, so the page stays fast with thousands of them.
 */
export async function loadAccounts(): Promise<{ open: AccountRecord[]; verifiedTotal: number }> {
  const [open, verified] = await Promise.all([
    db().from('profiles').select(ACCOUNT_COLUMNS).eq('role', 'citizen').in('verification_status', ['pending', 'rejected']).order('created_at'),
    db().from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'citizen').eq('verification_status', 'verified'),
  ]);
  const error = open.error ?? verified.error;
  if (error) fail(error.message);
  return { open: (open.data ?? []).map(r => fromAccount(r as unknown as AccountRow)), verifiedTotal: verified.count ?? 0 };
}

export const VERIFIED_PAGE = 25;
export const RECENT_DAYS = 30;

/** Search text → a PostgREST "or" filter on the account's own columns. Exported for tests. */
export const verifiedSearchFilter = (search: string): string | null => {
  const words = search.replace(/[^\p{L}\p{N}@.+ -]/gu, ' ').trim();
  if (!words) return null;
  const like = `%${words.replace(/\s+/g, '%')}%`;
  const digits = words.replace(/\D/g, '');
  const filters = [`full_name.ilike.${like}`, `email.ilike.${like}`];
  if (digits.length >= 4) filters.push(`mobile.ilike.%${digits}%`);
  return filters.join(',');
};

/**
 * Verified accounts, newest first, one page at a time.
 * No search: the last 30 days. With a search: every verified account whose name, email,
 * mobile or linked resident number matches.
 */
export async function searchVerified(search: string, offset = 0): Promise<{ rows: AccountRecord[]; hasMore: boolean }> {
  let query = db().from('profiles').select(ACCOUNT_COLUMNS).eq('role', 'citizen').eq('verification_status', 'verified');
  const text = search.trim();
  if (!text) {
    query = query.gte('verified_at', new Date(Date.now() - RECENT_DAYS * 86_400_000).toISOString());
  } else {
    const ors = [verifiedSearchFilter(text)].filter(Boolean) as string[];
    // A resident number ("SA-2026-1301", "1301") lives on the resident record: find those first.
    if (/\d/.test(text)) {
      const { data: rs, error: rsError } = await db().from('residents').select('id').ilike('resident_number', `%${text.replace(/[^A-Za-z0-9-]/g, '')}%`).limit(50);
      if (rsError) fail(rsError.message);
      if (rs?.length) ors.push(`resident_id.in.(${rs.map(r => r.id).join(',')})`);
    }
    if (!ors.length) return { rows: [], hasMore: false };
    query = query.or(ors.join(','));
  }
  // One extra row tells us whether there is another page.
  const { data, error } = await query.order('verified_at', { ascending: false, nullsFirst: false }).order('id').range(offset, offset + VERIFIED_PAGE);
  if (error) fail(error.message);
  const rows = (data ?? []).map(r => fromAccount(r as unknown as AccountRow));
  return { rows: rows.slice(0, VERIFIED_PAGE), hasMore: rows.length > VERIFIED_PAGE };
}

/** The app account linked to a resident record, if any (Admin → Residents). */
export async function accountForResident(residentId: string): Promise<AccountRecord | null> {
  const { data, error } = await db().from('profiles').select(ACCOUNT_COLUMNS).eq('resident_id', residentId).maybeSingle();
  if (error) fail(error.message);
  return data ? fromAccount(data as unknown as AccountRow) : null;
}

/** "Check again": a not-verified account goes back to the waiting list. */
export async function reopenAccount(profileId: string): Promise<void> {
  const { error } = await db().from('profiles').update({ verification_status: 'pending', rejection_reason: null }).eq('id', profileId);
  if (error) fail(error.message);
}

/* ---------- Finding the person in the resident records ---------- */

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

/** Splits "Juan Dela Cruz" into a best guess. Staff can correct it on the form. */
export function splitName(full: string): { firstName: string; middleName: string; lastName: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { firstName: parts[0] ?? '', middleName: '', lastName: '' };
  // Filipino surnames often start with these: "Dela Cruz", "De los Santos", "San Juan".
  const PARTICLES = new Set(['de', 'dela', 'del', 'delos', 'de los', 'los', 'la', 'san', 'sta', 'sta.', 'santa', 'santo', 'sto', 'sto.']);
  let start = parts.length - 1;
  while (start > 1 && PARTICLES.has(parts[start - 1].toLowerCase())) start--;
  return { firstName: parts.slice(0, start).join(' '), middleName: '', lastName: parts.slice(start).join(' ') };
}

type ResidentRow = {
  id: string; resident_number: string; first_name: string; middle_name: string | null; last_name: string; suffix: string | null;
  birth_date: string; address: string; purok: string; contact_number: string; email: string | null;
};

/** Why a record might be this person. Exported for tests. */
export function matchReasons(acc: PendingAccount, r: Omit<ResidentRow, 'id' | 'resident_number' | 'birth_date' | 'purok'>): string[] {
  const reasons: string[] = [];
  const mobile = normalizeMobile(acc.mobile);
  if (mobile && r.contact_number && normalizeMobile(r.contact_number) === mobile) reasons.push('Same mobile number');
  if (acc.email && r.email && acc.email.toLowerCase() === r.email.toLowerCase()) reasons.push('Same email');
  const accName = norm(acc.name);
  const last = norm(r.last_name);
  const first = norm(r.first_name).split(' ')[0];
  if (last && accName.includes(last)) reasons.push(first && accName.split(' ').includes(first) ? 'Same name' : 'Same last name');
  if (sameAddress(acc.address, r.address)) reasons.push('Similar address');
  return reasons;
}

/** Words every address has; they say nothing about whether two addresses are the same. */
const GENERIC = new Set(['st', 'street', 'ave', 'avenue', 'rd', 'road', 'purok', 'brgy', 'barangay', 'sto', 'angel', 'san', 'pablo', 'city', 'laguna', 'blk', 'block', 'lot', 'phase', 'subd', 'subdivision', 'village']);

/** Same house number and the same street name, e.g. "#42 Sampaguita St." and "42 Sampaguita Street, Purok 2". */
const sameAddress = (a: string, b: string) => {
  const parts = (s: string) => {
    const w = norm(s).split(' ');
    return { house: w.find(x => /^\d+[a-z]?$/.test(x)), street: w.filter(x => x.length >= 3 && !/\d/.test(x) && !GENERIC.has(x)) };
  };
  const x = parts(a);
  const y = parts(b);
  if (!x.house || !y.house || x.house !== y.house) return false;
  return x.street.some(w => y.street.includes(w));
};

const WEIGHT: Record<string, number> = { 'Same mobile number': 4, 'Same email': 4, 'Same name': 3, 'Same last name': 1, 'Similar address': 2 };

/**
 * Resident records that might be this person: same mobile, same email, or same last name.
 * Search by name too, for when staff know them under another name.
 */
export async function findResidentMatches(acc: PendingAccount, search = ''): Promise<ResidentMatch[]> {
  // PostgREST "or" filters: keep values to letters, digits and spaces so commas can't break them.
  const safe = (s: string) => s.replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
  const filters: string[] = [];
  if (search.trim()) {
    for (const w of safe(search).split(' ').filter(w => w.length >= 2).slice(0, 3))
      filters.push(`last_name.ilike.%${w}%`, `first_name.ilike.%${w}%`, `resident_number.ilike.%${w}%`);
  } else {
    const mobile = normalizeMobile(acc.mobile);
    if (/^09\d{9}$/.test(mobile)) filters.push(`contact_number.eq.${mobile}`);
    if (acc.email && /^[^\s,()]+@[^\s,()]+$/.test(acc.email)) filters.push(`email.ilike.${acc.email}`);
    const { lastName } = splitName(acc.name);
    const last = safe(lastName);
    if (last.length >= 2) filters.push(`last_name.ilike.%${last}%`);
  }
  if (!filters.length) return [];

  const { data, error } = await db()
    .from('residents')
    .select('id, resident_number, first_name, middle_name, last_name, suffix, birth_date, address, purok, contact_number, email')
    .eq('status', 'active')
    .or(filters.join(','))
    .limit(20);
  if (error) fail(error.message);
  const rows = (data ?? []) as ResidentRow[];
  const ids = rows.map(r => r.id);
  const linked = new Set<string>();
  if (ids.length) {
    const { data: linkedData, error: linkedError } = await db().from('profiles').select('resident_id').in('resident_id', ids);
    if (linkedError) fail(linkedError.message);
    for (const p of linkedData ?? []) if (p.resident_id) linked.add(p.resident_id as string);
  }

  return rankMatches(
    rows.map(r => ({
      id: r.id,
      residentNumber: r.resident_number,
      name: [r.first_name, r.middle_name, r.last_name, r.suffix].filter(Boolean).join(' '),
      birthDate: r.birth_date,
      address: r.address,
      purok: r.purok,
      contactNumber: r.contact_number,
      reasons: matchReasons(acc, r),
      linked: linked.has(r.id),
    })),
  );
}
const score = (m: ResidentMatch) => m.reasons.reduce((n, r) => n + (WEIGHT[r] ?? 0), 0);

/** Strongest matches first (same mobile or email, then same name), at most 8. */
export const rankMatches = (ms: ResidentMatch[]) => [...ms].sort((a, b) => score(b) - score(a)).slice(0, 8);

/* ---------- The ID they uploaded ---------- */

/** A link to the ID photo or PDF, good for 10 minutes. Null if they didn't upload one. */
export async function idFileLink(profileId: string): Promise<{ url: string; isPdf: boolean } | null> {
  const store = db().storage.from('uploads');
  const { data: files, error } = await store.list(profileId, { search: 'valid-id' });
  if (error) fail(error.message);
  const file = (files ?? []).find(f => f.name.startsWith('valid-id'));
  if (!file) return null;
  const { data, error: urlError } = await store.createSignedUrl(`${profileId}/${file.name}`, 600);
  if (urlError || !data) fail(urlError?.message ?? 'Could not open the ID.');
  return { url: data!.signedUrl, isPdf: file.name.toLowerCase().endsWith('.pdf') };
}

/* ---------- Decisions ---------- */

export async function linkAccount(profileId: string, residentId: string): Promise<void> {
  const { error } = await db()
    .from('profiles')
    .update({ resident_id: residentId, verification_status: 'verified' })
    .eq('id', profileId);
  if (error?.code === '23505') throw new Error('That resident record is already linked to another account.');
  if (error) fail(error.message);
}

/** Creates the resident record, then links the account to it. Returns the new resident number. */
export async function createResidentAndLink(profileId: string, r: NewResident): Promise<string> {
  const payload = {
    first_name: r.firstName.trim(),
    middle_name: r.middleName?.trim() || null,
    last_name: r.lastName.trim(),
    birth_date: r.birthDate,
    gender: r.gender,
    civil_status: r.civilStatus,
    address: r.address.trim(),
    purok: r.purok,
    contact_number: r.contactNumber ? normalizeMobile(r.contactNumber) : '',
    email: r.email?.trim() || null,
  };
  // Prefer atomic RPC (Section 20 of schema.sql); fall back cleanly on older databases.
  const rpc = await db().rpc('create_resident_and_link', { p_profile_id: profileId, p_resident: payload });
  if (!rpc.error && typeof rpc.data === 'string') return rpc.data;
  if (rpc.error && rpc.error.code !== 'PGRST202' && !/could not find the function/i.test(rpc.error.message)) {
    fail(rpc.error.message);
  }

  const { data, error } = await db()
    .from('residents')
    .insert({ ...payload, is_senior: age(r.birthDate) >= 60 })
    .select('id, resident_number')
    .single();
  if (error || !data) fail(error?.message ?? 'The resident record was not saved.');
  try {
    await linkAccount(profileId, data!.id);
  } catch (e) {
    // Don't leave a resident record nobody is linked to: remove it, then report the failure.
    await db().from('residents').delete().eq('id', data!.id);
    throw e;
  }
  await startOwnHousehold(data!.id, r);
  return data!.resident_number;
}

/**
 * A new resident from a sign-up gets their own household (they are its head), so Programs can
 * check income and 4Ps once staff record them. If this fails the account is still verified;
 * staff can use "Start a household" on the resident's record.
 */
async function startOwnHousehold(residentId: string, r: NewResident): Promise<void> {
  const hh = await db()
    .from('households')
    .insert({ purok: r.purok, address: r.address.trim(), head_resident_id: residentId })
    .select('id')
    .single();
  if (hh.error || !hh.data) return;
  const res = await db().from('residents').update({ household_id: hh.data.id, is_household_head: true }).eq('id', residentId).select('id');
  if (res.error || !res.data?.length) await db().from('households').delete().eq('id', hh.data.id);
}

export async function rejectAccount(profileId: string, reason: string): Promise<void> {
  const { error } = await db()
    .from('profiles')
    .update({ verification_status: 'rejected', rejection_reason: reason.trim() })
    .eq('id', profileId);
  if (error) fail(error.message);
}

export const age = (birth: string) => {
  const b = new Date(`${birth}T00:00:00`);
  const n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a -= 1;
  return a;
};
