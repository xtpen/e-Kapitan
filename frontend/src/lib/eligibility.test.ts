import { describe, expect, it } from 'vitest';
import type { Household, Resident } from '../types';
import { ageOn, describeHouseholdRule, describeMemberRule, matchProgram, memberMeets, type Program } from './eligibility';

const ON = new Date(2026, 11, 11);
const hh = (id: string, over: Partial<Household> = {}): Household => ({
  id, householdNumber: `HH-${id}`, headName: '', headResidentId: '', purok: 'Purok 1', address: '', memberCount: 0,
  monthlyIncomeBracket: 'Below ₱10,000', is4PsBeneficiary: false, ...over,
});
let n = 0;
const res = (householdId: string, over: Partial<Resident> = {}): Resident => ({
  id: `r${++n}`, residentNumber: `R-${n}`, firstName: `P${n}`, lastName: 'Cruz', birthDate: '1990-01-01', gender: 'Female',
  civilStatus: 'Single', address: '', purok: 'Purok 1', householdId, isHouseholdHead: false, contactNumber: '', occupation: '',
  isSenior: false, isPWD: false, isVoter: false, registeredDate: '2024-01-01', status: 'active', ...over,
});
const prog = (over: Partial<Program>): Program => ({ id: 'p', name: 'P', description: '', householdRules: [], memberRules: [], status: 'active', ...over });

describe('ageOn', () => {
  it('counts full years and the birthday itself', () => {
    expect(ageOn('1966-12-11', ON)).toBe(60);
    expect(ageOn('1966-12-12', ON)).toBe(59);
    expect(ageOn('bad', ON)).toBeNaN();
  });
});

describe('memberMeets', () => {
  it('counts a 60-year-old as a senior even if the flag is not ticked', () => {
    expect(memberMeets(res('a', { birthDate: '1960-01-01' }), { kind: 'senior' }, ON)).toBe(true);
    expect(memberMeets(res('a'), { kind: 'senior' }, ON)).toBe(false);
  });
  it('checks age ranges, sex and occupation text', () => {
    const s = res('a', { birthDate: '2008-06-01', occupation: 'Senior High Student', gender: 'Male' });
    expect(memberMeets(s, { kind: 'age', min: 15, max: 24 }, ON)).toBe(true);
    expect(memberMeets(s, { kind: 'age', max: 17 }, ON)).toBe(false);
    expect(memberMeets(s, { kind: 'occupation', text: 'student' }, ON)).toBe(true);
    expect(memberMeets(s, { kind: 'occupation', text: '  ' }, ON)).toBe(false);
    expect(memberMeets(s, { kind: 'sex', value: 'Female' }, ON)).toBe(false);
  });
});

describe('matchProgram', () => {
  const households = [hh('A'), hh('B', { monthlyIncomeBracket: '₱40,000 – ₱69,999' }), hh('C', { monthlyIncomeBracket: '' }), hh('D', { monthlyIncomeBracket: '₱10,000 – ₱19,999' })];
  const residents = [
    res('A', { birthDate: '1950-01-01' }), res('A'),
    res('B', { birthDate: '1950-01-01' }),
    res('C', { birthDate: '1955-01-01' }),
    res('D', { birthDate: '1950-01-01' }), res('D', { birthDate: '1951-01-01' }),
    res('D', { birthDate: '1940-01-01', status: 'deceased' }),
  ];
  const seniors = prog({ householdRules: [{ kind: 'income', atMost: 1 }], memberRules: [{ kind: 'senior' }] });

  it('lists only households that pass every rule, with the members who qualify', () => {
    const m = matchProgram(seniors, households, residents, ON);
    expect(m.map((x) => x.householdId)).toEqual(['A', 'D', 'C']);
    expect(m.find((x) => x.householdId === 'D')!.qualifying).toHaveLength(2); // the deceased member is left out
  });
  it('puts a household with no income recorded on a "check" list instead of dropping it', () => {
    const c = matchProgram(seniors, households, residents, ON).find((x) => x.householdId === 'C')!;
    expect(c.result).toBe('check');
    expect(c.missing).toEqual(['Income bracket not recorded']);
    const legacy = matchProgram(seniors, [hh('C', { monthlyIncomeBracket: '₱12,000 - ₱18,000' })], residents, ON).find((x) => x.householdId === 'C')!;
    expect(legacy.missing[0]).toMatch(/not one of the brackets/);
  });
  it('orders by lowest income, then more qualifying members', () => {
    const m = matchProgram(prog({ memberRules: [{ kind: 'senior' }] }), households, residents, ON);
    expect(m.map((x) => x.householdId)).toEqual(['A', 'D', 'B', 'C']);
  });
  it('with no member rules, a household rule alone decides', () => {
    const r = [res('A', { isIndigent: true }), res('B')];
    expect(matchProgram(prog({ householdRules: [{ kind: 'indigent' }] }), households, r, ON).map((x) => x.householdId)).toEqual(['A']);
    expect(matchProgram(prog({ householdRules: [{ kind: 'size', atLeast: 2 }] }), households, residents, ON).map((x) => x.householdId)).toEqual(['A', 'D']);
    expect(matchProgram(prog({ householdRules: [{ kind: 'fourPs' }] }), [hh('A', { is4PsBeneficiary: true })], residents, ON).map((x) => x.householdId)).toEqual(['A']);
  });
  it('gives the reasons in plain words', () => {
    const a = matchProgram(seniors, households, residents, ON)[0];
    expect(a.reasons[0]).toBe('Income ₱10,000 – ₱19,999 or lower');
    expect(a.reasons[1]).toMatch(/^Senior citizen: P\d+ Cruz$/);
  });
});

describe('describe rules', () => {
  it('reads naturally', () => {
    expect(describeHouseholdRule({ kind: 'income', atMost: 0 })).toBe('Income Below ₱10,000');
    expect(describeHouseholdRule({ kind: 'purok', values: ['Purok 1', 'Purok 2'] })).toBe('In Purok 1 or Purok 2');
    expect(describeMemberRule({ kind: 'age', min: 60 })).toBe('Aged 60 or older');
    expect(describeMemberRule({ kind: 'age', max: 5 })).toBe('Aged 5 or younger');
  });
});
