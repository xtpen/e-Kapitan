import { describe, expect, it } from 'vitest';
import { matchReasons, splitName, verifiedSearchFilter, type PendingAccount } from './accounts';

const acc: PendingAccount = {
  id: 'p1',
  name: 'Paolo Dela Cruz',
  email: 'paolo.dc@example.com',
  mobile: '+63 999 888 7766',
  address: '45 Mabini Street, Purok 3',
  createdAt: '2026-12-01T08:00:00Z',
};

const record = (over: Partial<Parameters<typeof matchReasons>[1]> = {}) => ({
  first_name: 'Paolo',
  middle_name: null,
  last_name: 'Dela Cruz',
  suffix: null,
  address: '45 Mabini Street',
  contact_number: '09998887766',
  email: null,
  ...over,
});

describe('new accounts: guessing names', () => {
  it('keeps Filipino surname particles with the last name', () => {
    expect(splitName('Paolo Dela Cruz')).toEqual({ firstName: 'Paolo', middleName: '', lastName: 'Dela Cruz' });
    expect(splitName('Ana Maria de los Santos')).toEqual({ firstName: 'Ana Maria', middleName: '', lastName: 'de los Santos' });
    expect(splitName('Juan Santos')).toEqual({ firstName: 'Juan', middleName: '', lastName: 'Santos' });
  });

  it('handles a single word without crashing', () => {
    expect(splitName('Madonna')).toEqual({ firstName: 'Madonna', middleName: '', lastName: '' });
  });
});

describe('new accounts: why a record might be the same person', () => {
  it('matches the mobile number in any format (+63 vs 09)', () => {
    expect(matchReasons(acc, record())).toEqual(['Same mobile number', 'Same name', 'Similar address']);
  });

  it('says only "same last name" when the first name differs', () => {
    expect(matchReasons(acc, record({ first_name: 'Rosa', contact_number: '', address: 'Elsewhere' }))).toEqual(['Same last name']);
  });

  it('ignores accents and capital letters in names', () => {
    expect(matchReasons({ ...acc, name: 'paolo dela cruz' }, record({ last_name: 'Dela Crúz', contact_number: '', address: '' }))).toEqual(['Same name']);
  });

  it('needs the same house number and street for "similar address"', () => {
    const other = { first_name: 'Ana', last_name: 'Reyes', contact_number: '' };
    expect(matchReasons(acc, record({ ...other, address: '#45 Mabini St.' }))).toEqual(['Similar address']);
    expect(matchReasons(acc, record({ ...other, address: '12 Mabini Street, Purok 3' }))).toEqual([]);
    expect(matchReasons(acc, record({ ...other, address: '45 Rizal Street, Purok 3' }))).toEqual([]);
  });

  it('finds nothing for a different person', () => {
    expect(matchReasons(acc, record({ first_name: 'Ana', last_name: 'Reyes', contact_number: '09170000000', address: '9 Rizal Avenue' }))).toEqual([]);
  });
});

describe('verified accounts: database search', () => {
  it('searches name and email, and the mobile number when there are enough digits', () => {
    expect(verifiedSearchFilter('Regina Golez')).toBe('full_name.ilike.%Regina%Golez%,email.ilike.%Regina%Golez%');
    expect(verifiedSearchFilter('0917 123')).toContain('mobile.ilike.%0917123%');
  });

  it('drops characters that would break the filter (commas, brackets)', () => {
    expect(verifiedSearchFilter('a,b(c)')).toBe('full_name.ilike.%a%b%c%,email.ilike.%a%b%c%');
    expect(verifiedSearchFilter('  ,() ')).toBeNull();
  });
});
