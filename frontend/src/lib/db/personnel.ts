/*
 * Staff accounts in Supabase (Admin → Users & permissions). See supabase/migrations/007_staff_accounts.sql.
 * A super administrator adds a staff row with the person's email; the database links it to the account
 * that signed up with that email and makes it a staff account. Other staff only get a short directory
 * (names, positions, areas), for lists like "Handled by".
 */
import { supabase } from '../supabase';
import type { AccessArea, Personnel } from '../../types';

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export const fromPersonnel = (r: Row): Personnel => ({
  id: r.id,
  name: r.name,
  position: r.position,
  role: r.role,
  access: (r.access ?? []) as AccessArea[],
  email: r.email ?? '',
  mobile: r.mobile ?? '',
  status: r.status,
  lastActive: r.last_active ?? undefined,
  addedOn: r.added_on ?? '',
  accountLinked: r.profile_id === undefined ? undefined : Boolean(r.profile_id),
});

/** App fields → columns; only what is given. The account link is set by the database from the email. */
export const toPersonnel = (p: Partial<Personnel>) => {
  const row: Row = {
    id: p.id,
    name: p.name,
    position: p.position,
    role: p.role,
    access: p.access,
    email: p.email === undefined ? undefined : p.email.trim().toLowerCase(),
    mobile: p.mobile,
    status: p.status,
  };
  for (const k of Object.keys(row)) if (row[k] === undefined) delete row[k];
  return row;
};

/**
 * Super administrators (and staff with "users" access) get the full list; everyone else on staff
 * gets the directory without emails or mobile numbers.
 */
export async function loadPersonnel(canManage: boolean): Promise<Personnel[]> {
  if (!supabase) return [];
  if (canManage) {
    const { data, error } = await supabase.from('personnel').select('*').order('name');
    if (error) throw new Error(error.message);
    return (data ?? []).map(fromPersonnel);
  }
  const { data, error } = await supabase.rpc('staff_directory');
  if (error) throw new Error(error.message);
  return ((data ?? []) as Row[]).map(r => fromPersonnel({ ...r, email: '', mobile: '', added_on: '' }));
}

/** The signed-in staff member's own row: which areas they may open. */
export async function loadMyAccess(userId: string): Promise<AccessArea[] | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('personnel').select('access, status').eq('profile_id', userId).maybeSingle();
  if (error) throw new Error(error.message);
  // No staff record: the database gives an admin nothing until a super admin sets their access.
  if (!data) return [];
  return data.status === 'active' ? (data.access as AccessArea[]) : [];
}

/* ---------- Invite links (supabase/migrations/008_staff_invites.sql) ---------- */

export interface StaffInvite {
  code: string;
  expiresAt: string;
}

/** The link to send: the app's address with ?join=CODE. */
export const inviteLink = (code: string) => `${window.location.origin}/?join=${code}`;

/** The invite code in this page's address, if it was opened from an invite link. */
export const joinCodeFromAddress = (): string | null => {
  try {
    const code = new URLSearchParams(window.location.search).get('join');
    return code && /^[0-9A-Za-z-]{6,20}$/.test(code) ? code.toUpperCase() : null;
  } catch {
    return null;
  }
};

/** A new single-use invite for a staff member (replaces an unused one). */
export async function createInvite(staffId: string): Promise<StaffInvite> {
  if (!supabase) throw new Error('Not connected.');
  const { data, error } = await supabase.rpc('create_staff_invite', { staff_id: staffId });
  const row = (data as Row[] | null)?.[0];
  if (error || !row) throw new Error(error?.message ?? 'The invite was not made.');
  return { code: row.code, expiresAt: row.expires_at };
}

export type InviteCheck = { staffName: string; position: string; status: 'ok' | 'used' | 'expired' | 'closed' } | null;

/** What the join page shows: who the invite is for, and whether it still works. */
export async function checkInvite(code: string): Promise<InviteCheck> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('check_staff_invite', { invite_code: code });
  // A connection problem is not a wrong link: let the page say so.
  if (error) throw new Error(error.message);
  const row = (data as Row[] | null)?.[0];
  return row ? { staffName: row.staff_name, position: row.position, status: row.status } : null;
}

/** Signed in already: use the invite for this account. */
export async function acceptInvite(code: string): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc('accept_staff_invite', { invite_code: code });
  if (error) throw new Error(error.message);
  return data === true;
}

/* ---------- Picking an account that already exists ---------- */

export interface AccountChoice {
  id: string;
  name: string;
  email: string;
  mobile: string;
  verified: boolean;
}

/** Resident accounts (not already staff) whose name or email matches. */
export async function searchAccounts(text: string): Promise<AccountChoice[]> {
  if (!supabase) return [];
  const q = text.replace(/[^\p{L}\p{N}@.+ -]/gu, ' ').trim();
  if (q.length < 2) return [];
  const like = `%${q.replace(/\s+/g, '%')}%`;
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, mobile, verification_status')
    .eq('role', 'citizen')
    .or(`full_name.ilike.${like},email.ilike.${like}`)
    .order('full_name')
    .limit(8);
  if (error) throw new Error(error.message);
  return (data ?? []).map(p => ({ id: p.id, name: p.full_name || p.email, email: p.email ?? '', mobile: p.mobile ?? '', verified: p.verification_status === 'verified' }));
}
