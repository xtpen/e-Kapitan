/** Barangay programs and their eligibility rules (migrations/017, lib/eligibility.ts). */
import { supabase } from '../supabase';
import type { HouseholdRule, MemberRule, Program } from '../eligibility';

export type ProgramRow = {
  id: string;
  name: string;
  description: string;
  household_rules: HouseholdRule[];
  member_rules: MemberRule[];
  status: 'active' | 'closed';
  updated_at: string;
};

export const fromProgram = (p: ProgramRow): Program => ({
  id: p.id,
  name: p.name,
  description: p.description ?? '',
  householdRules: Array.isArray(p.household_rules) ? p.household_rules : [],
  memberRules: Array.isArray(p.member_rules) ? p.member_rules : [],
  status: p.status,
  updatedAt: p.updated_at,
});

export const toProgram = (p: Partial<Program>): Partial<ProgramRow> => {
  const row: Partial<ProgramRow> = {};
  if (p.id !== undefined) row.id = p.id;
  if (p.name !== undefined) row.name = p.name.trim();
  if (p.description !== undefined) row.description = p.description.trim();
  if (p.householdRules !== undefined) row.household_rules = p.householdRules;
  if (p.memberRules !== undefined) row.member_rules = p.memberRules;
  if (p.status !== undefined) row.status = p.status;
  return row;
};

/** Programs, newest first; null when the table is missing (017 not run) or refused. */
export async function loadPrograms(): Promise<Program[] | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('programs').select('*').order('created_at', { ascending: false });
  return error ? null : (data as ProgramRow[]).map(fromProgram);
}
