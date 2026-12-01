import { describe, expect, it } from 'vitest';
import { fromHousehold, fromResident, toResident, type ResidentRow } from './residents';

const row: ResidentRow = {
  id: 'r1',
  resident_number: 'SA-2026-1300',
  first_name: 'Juan',
  middle_name: null,
  last_name: 'Dela Cruz',
  suffix: 'Jr.',
  birth_date: '1990-02-03',
  gender: 'Male',
  civil_status: 'Married',
  address: '12 Rizal Street',
  purok: 'Purok 3 - Bukidnon',
  household_id: 'h1',
  is_household_head: true,
  contact_number: '09171234567',
  email: null,
  occupation: 'Farmer',
  is_senior: false,
  is_pwd: false,
  is_indigent: true,
  is_voter: true,
  registered_date: '2026-12-02',
  status: 'active',
  notes: null,
};

describe('residents: database rows ↔ app records', () => {
  it('reads a resident, turning nulls into empty values', () => {
    const r = fromResident(row);
    expect(r).toMatchObject({ residentNumber: 'SA-2026-1300', lastName: 'Dela Cruz', suffix: 'Jr.', householdId: 'h1', isIndigent: true });
    expect(r.middleName).toBeUndefined();
    expect(r.email).toBeUndefined();
  });

  it('round-trips every column', () => {
    expect(toResident(fromResident(row))).toEqual({ ...row, middle_name: null, email: null, notes: null });
  });

  it('an edit only sends what changed, and clearing an email saves null', () => {
    expect(toResident({ status: 'transferred' })).toEqual({ status: 'transferred' });
    expect(toResident({ contactNumber: '09170000000', email: undefined })).toEqual({ contact_number: '09170000000', email: null });
  });

  it('works out a household’s head and size from its members', () => {
    const members = [fromResident(row), fromResident({ ...row, id: 'r2', first_name: 'Ana', is_household_head: false })];
    const h = fromHousehold(
      { id: 'h1', household_number: 'HH-2026-0001', head_resident_id: null, purok: 'Purok 3 - Bukidnon', address: '12 Rizal Street', monthly_income_bracket: '', is_4ps_beneficiary: false },
      members,
    );
    expect(h).toMatchObject({ headName: 'Juan Dela Cruz Jr.', headResidentId: 'r1', memberCount: 2 });
  });
});
