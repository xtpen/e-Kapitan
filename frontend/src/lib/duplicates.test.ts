import { describe, expect, it } from 'vitest';
import { birthScore, compare, findDuplicates, flaggedPairs, jaro, jaroWinkler, nameScore, normalize, normalizeSuffix, orderPair, scanAll } from './duplicates';
import type { Resident } from '../types';

const person = (over: Partial<Resident>): Resident => ({
  id: 'r',
  residentNumber: 'SA-2026-0001',
  firstName: 'Juan',
  lastName: 'Dela Cruz',
  birthDate: '1990-03-15',
  gender: 'Male',
  civilStatus: 'Single',
  address: '12 Rizal St.',
  purok: 'Purok 1',
  householdId: '',
  isHouseholdHead: false,
  contactNumber: '',
  occupation: '',
  isSenior: false,
  isPWD: false,
  isVoter: false,
  registeredDate: '2026-01-10',
  status: 'active',
  ...over,
});

const round = (v: number) => Math.round(v * 1000) / 1000;

describe('Jaro-Winkler', () => {
  it('gives the published values', () => {
    expect(round(jaro('martha', 'marhta'))).toBe(0.944);
    expect(round(jaroWinkler('martha', 'marhta'))).toBe(0.961);
    expect(round(jaroWinkler('dwayne', 'duane'))).toBe(0.84);
    expect(round(jaroWinkler('dixon', 'dicksonx'))).toBe(0.813);
  });

  it('is 1 for the same text and 0 when nothing matches', () => {
    expect(jaroWinkler('santos', 'santos')).toBe(1);
    expect(jaroWinkler('abc', 'xyz')).toBe(0);
    expect(jaroWinkler('', 'abc')).toBe(0);
  });
});

describe('normalizing', () => {
  it('lowercases and drops accents, punctuation and extra spaces', () => {
    expect(normalize('  Ma. Niña   Dela-Cruz ')).toBe('maria nina dela cruz');
  });

  it('standardizes suffixes', () => {
    expect(normalizeSuffix('Jr.')).toBe('jr');
    expect(normalizeSuffix('Junior')).toBe('jr');
    expect(normalizeSuffix('III')).toBe('iii');
    expect(normalizeSuffix('')).toBe('');
  });
});

describe('the parts of the score', () => {
  it('treats spelling of compound surnames and middle initials as the same', () => {
    expect(nameScore(person({ lastName: 'Delacruz', middleName: 'R.' }), person({ middleName: 'Reyes' }))).toBe(1);
  });

  it('skips a missing middle name and rescales the weights', () => {
    const s = nameScore(person({ firstName: 'Jon' }), person({ middleName: 'Reyes' }));
    expect(s).toBeCloseTo((0.4 * 1 + 0.4 * jaroWinkler('jon', 'juan')) / 0.8, 6);
  });

  it('ignores a suffix typed into the last name', () => {
    expect(nameScore(person({ lastName: 'Reyes Sr.' }), person({ lastName: 'Reyes' }))).toBe(1);
  });

  it('scores birth dates: same 1, day and month swapped 0.5, else 0', () => {
    expect(birthScore('1990-03-05', '1990-03-05')).toBe(1);
    expect(birthScore('1990-03-05', '1990-05-03')).toBe(0.5);
    expect(birthScore('1990-03-05', '1991-03-05')).toBe(0);
  });
});

describe('compare', () => {
  it('flags the sample pair (same person written two ways)', () => {
    const a = person({ id: 'a', firstName: 'Maria Corazon', middleName: 'Del Rosario', lastName: 'Santos', birthDate: '1988-05-14', address: '#42 Sampaguita St., Purok 2', householdId: 'hh-101' });
    const b = person({ id: 'b', firstName: 'Maria C.', middleName: 'D.', lastName: 'Santos', birthDate: '1988-05-14', address: '42 Sampaguita Street, Purok 2', householdId: 'hh-101' });
    const m = compare(a, b);
    expect(m.score).toBeGreaterThan(0.95);
    expect(m.fields).toEqual([expect.stringMatching(/^Names look alike \(\d+%\)$/), 'Same birthdate', 'Same household']);
  });

  it('S = 0.5 × name + 0.3 × birth + 0.2 × address', () => {
    const m = compare(person({ address: '12 Rizal Street' }), person({ birthDate: '1990-07-22' }));
    // same name (1), different birth date (0), addresses alike
    expect(m.score).toBeCloseTo(0.5 + 0.2 * jaroWinkler('12 rizal st', '12 rizal street'), 6);
  });

  it('does not flag a father and son with the same name', () => {
    const father = person({ id: 'f', suffix: 'Sr.', birthDate: '1965-08-02', householdId: 'h1' });
    const son = person({ id: 's', suffix: 'Jr.', birthDate: '1992-01-20', householdId: 'h1' });
    const m = compare(father, son);
    expect(m.score).toBeLessThan(0.85);
    expect(m.fields).toContain('Different suffix (Sr. and Jr.)');
  });
});

describe('findDuplicates and scanAll', () => {
  const kept = person({ id: 'old', registeredDate: '2025-02-01' });
  const typo = person({ id: 'new', firstName: 'Jaun', lastName: 'Dela Cruz', registeredDate: '2026-12-10' });
  const swapped = person({ id: 'swap', lastName: 'Delacruz', birthDate: '1990-15-03', address: '12 Rizal St' });
  const other = person({ id: 'x', firstName: 'Pedro', lastName: 'Garcia', birthDate: '1975-11-30', address: '5 Mabini St.' });

  it('finds the likely duplicates of a new record, best first', () => {
    const found = findDuplicates(typo, [kept, other, typo]);
    expect(found.map(m => m.other.id)).toEqual(['old']);
    expect(found[0].score).toBeGreaterThanOrEqual(0.85);
  });

  it('leaves out archived records', () => {
    expect(findDuplicates(typo, [{ ...kept, status: 'archived' }])).toEqual([]);
  });

  it('only compares candidates (same birth year or same first letter of the last name)', () => {
    const farAway = person({ id: 'far', lastName: 'Ocampo', birthDate: '1950-01-01' });
    expect(findDuplicates(farAway, [kept])).toEqual([]);
  });

  it('checks every pair once', () => {
    const pairs = scanAll([kept, typo, swapped, other]).map(p => [p.a.id, p.b.id].sort().join('+'));
    expect(pairs).toContain('new+old');
    expect(new Set(pairs).size).toBe(pairs.length);
    expect(pairs.some(p => p.includes('x'))).toBe(false);
  });

  it('archives the newer record if merged', () => {
    const [source, keep] = orderPair(kept, typo);
    expect([source.id, keep.id]).toEqual(['new', 'old']);
  });

  it('knows a pair already flagged, in either order', () => {
    const set = flaggedPairs([{ id: 'f', sourceResidentId: 'new', matchedResidentId: 'old', matchScore: 90, matchingFields: [], status: 'false_positive', detectedDate: '' }]);
    expect(set.has('new:old')).toBe(true);
  });
});
