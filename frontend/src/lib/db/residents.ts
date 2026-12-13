/*
 * Resident records and households in Supabase (Admin → Residents).
 * Staff with "residents" access read and change every record; a resident reads only their own
 * and may change only their mobile number and email (see supabase/schema.sql, residents_guard).
 */
import { supabase } from '../supabase';
import type { DuplicateRecordFlag, Household, Resident } from '../../types';

export type ResidentRow = {
  id: string;
  resident_number: string;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  suffix: string | null;
  birth_date: string;
  gender: Resident['gender'];
  civil_status: Resident['civilStatus'];
  address: string;
  purok: string;
  household_id: string | null;
  is_household_head: boolean;
  contact_number: string;
  email: string | null;
  occupation: string;
  is_senior: boolean;
  is_pwd: boolean;
  is_indigent: boolean;
  is_voter: boolean;
  registered_date: string;
  status: Resident['status'];
  notes: string | null;
};

export type HouseholdRow = {
  id: string;
  household_number: string;
  head_resident_id: string | null;
  purok: string;
  address: string;
  monthly_income_bracket: string;
  is_4ps_beneficiary: boolean;
};

export const fromResident = (r: ResidentRow): Resident => ({
  id: r.id,
  residentNumber: r.resident_number,
  firstName: r.first_name,
  middleName: r.middle_name ?? undefined,
  lastName: r.last_name,
  suffix: r.suffix ?? undefined,
  birthDate: r.birth_date,
  gender: r.gender,
  civilStatus: r.civil_status,
  address: r.address,
  purok: r.purok,
  householdId: r.household_id ?? '',
  isHouseholdHead: r.is_household_head,
  contactNumber: r.contact_number,
  email: r.email ?? undefined,
  occupation: r.occupation,
  isSenior: r.is_senior,
  isPWD: r.is_pwd,
  isIndigent: r.is_indigent,
  isVoter: r.is_voter,
  registeredDate: r.registered_date,
  status: r.status,
  notes: r.notes ?? undefined,
});

/** App fields → columns. Only what is given; `id`, number and registered date are left to the database unless set. */
export const toResident = (r: Partial<Resident>): Partial<ResidentRow> => {
  const row: Partial<ResidentRow> = {
    id: r.id,
    resident_number: r.residentNumber,
    first_name: r.firstName,
    middle_name: r.middleName === undefined ? undefined : r.middleName || null,
    last_name: r.lastName,
    suffix: r.suffix === undefined ? undefined : r.suffix || null,
    birth_date: r.birthDate,
    gender: r.gender,
    civil_status: r.civilStatus,
    address: r.address,
    purok: r.purok,
    household_id: r.householdId === undefined ? undefined : r.householdId || null,
    is_household_head: r.isHouseholdHead,
    contact_number: r.contactNumber,
    email: r.email === undefined ? undefined : r.email || null,
    occupation: r.occupation,
    is_senior: r.isSenior,
    is_pwd: r.isPWD,
    is_indigent: r.isIndigent,
    is_voter: r.isVoter,
    registered_date: r.registeredDate,
    status: r.status,
    notes: r.notes === undefined ? undefined : r.notes || null,
  };
  // `'key' in r` keeps an explicit clear (e.g. email: undefined → null) when the caller passed the key.
  for (const k of Object.keys(row) as (keyof ResidentRow)[]) if (row[k] === undefined) delete row[k];
  const optional = { middleName: 'middle_name', suffix: 'suffix', householdId: 'household_id', email: 'email', notes: 'notes' } as const;
  for (const [app, col] of Object.entries(optional)) if (app in r && row[col] === undefined) row[col] = null;
  return row;
};

/** Head name and member count come from the residents, so they never go stale. */
export const fromHousehold = (
  h: HouseholdRow,
  residents: Resident[],
  byHousehold?: Map<string, Resident[]>,
  byId?: Map<string, Resident>,
): Household => {
  const members = byHousehold ? (byHousehold.get(h.id) ?? []) : residents.filter(r => r.householdId === h.id);
  const head = (h.head_resident_id ? (byId ? byId.get(h.head_resident_id) : residents.find(r => r.id === h.head_resident_id)) : undefined) ?? members.find(r => r.isHouseholdHead);
  return {
    id: h.id,
    householdNumber: h.household_number,
    headName: head ? [head.firstName, head.middleName, head.lastName, head.suffix].filter(Boolean).join(' ') : '',
    headResidentId: head?.id ?? '',
    purok: h.purok,
    address: h.address,
    memberCount: members.length,
    monthlyIncomeBracket: h.monthly_income_bracket,
    is4PsBeneficiary: h.is_4ps_beneficiary,
  };
};

/**
 * Residents the signed-in person may see (everyone for staff, just themselves for a resident),
 * and households (staff only). PostgREST returns at most 1,000 rows per request, so read in pages.
 */
export async function loadResidents(): Promise<{ residents: Resident[]; households: Household[] }> {
  if (!supabase) return { residents: [], households: [] };
  const rows: ResidentRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('residents').select('*').order('last_name').order('id').range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as ResidentRow[]));
    if (!data || data.length < 1000) break;
  }
  const residents = rows.map(fromResident);
  const hhRows: HouseholdRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data: hh, error } = await supabase.from('households').select('*').order('id').range(from, from + 999);
    if (error) throw new Error(error.message);
    hhRows.push(...((hh ?? []) as HouseholdRow[]));
    if (!hh || hh.length < 1000) break;
  }
  const byHousehold = new Map<string, Resident[]>();
  const byId = new Map<string, Resident>();
  for (const r of residents) {
    byId.set(r.id, r);
    if (r.householdId) {
      const list = byHousehold.get(r.householdId);
      if (list) list.push(r);
      else byHousehold.set(r.householdId, [r]);
    }
  }
  return { residents, households: hhRows.map(h => fromHousehold(h, residents, byHousehold, byId)) };
}

/* ---------- Possible duplicate records (migrations/013) ---------- */

type FlagRow = {
  id: string;
  source_resident_id: string;
  matched_resident_id: string;
  match_score: number;
  matching_fields: string[] | null;
  status: DuplicateRecordFlag['status'];
  detected_at: string;
  reviewed_by: string | null;
  resolution_notes: string | null;
};

export const fromFlag = (f: FlagRow): DuplicateRecordFlag => ({
  id: f.id,
  sourceResidentId: f.source_resident_id,
  matchedResidentId: f.matched_resident_id,
  matchScore: f.match_score,
  matchingFields: f.matching_fields ?? [],
  status: f.status,
  detectedDate: f.detected_at,
  reviewedBy: f.reviewed_by ?? undefined,
  resolutionNotes: f.resolution_notes ?? undefined,
});

/** A new flag. Status, reviewer and time are left to the database. */
export const toFlagInsert = (f: DuplicateRecordFlag) => ({
  id: f.id,
  source_resident_id: f.sourceResidentId,
  matched_resident_id: f.matchedResidentId,
  match_score: Math.round(f.matchScore),
  matching_fields: f.matchingFields,
});

/** Staff with "residents" access. Before migration 013 runs, the table is missing: no flags. */
export async function loadDuplicateFlags(): Promise<DuplicateRecordFlag[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('duplicate_flags').select('*').order('detected_at', { ascending: false }).limit(1000);
  if (error) {
    console.warn('Could not load duplicate_flags:', error.message);
    return [];
  }
  return ((data ?? []) as FlagRow[]).map(fromFlag);
}
