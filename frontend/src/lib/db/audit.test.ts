import { describe, expect, it } from 'vitest';
import { fromAudit } from './audit';
import { dateTimeValue, formatShortDateTime } from '../../components/ui/format';

describe('audit log: database rows → app records', () => {
  it('reads an entry, with the address it came from when known', () => {
    const l = fromAudit({ id: 'a1', timestamp: '2026-12-02T09:52:56.561+00:00', user_name: 'Elena Ramos', user_role: 'Records Clerk', action: 'Approved', category: 'Documents', details: null, ip_address: null });
    expect(l).toMatchObject({ userName: 'Elena Ramos', details: '', ipAddress: undefined });
  });
});

describe('dates from the database read the same as the demo ones', () => {
  it('sorts and shows timestamps with milliseconds and a time zone', () => {
    const iso = '2026-12-02T09:52:56.561+00:00';
    expect(dateTimeValue(iso)).toBe(Date.parse(iso));
    expect(dateTimeValue('2026-12-02T09:52:56.561Z')).toBe(Date.parse(iso));
    expect(formatShortDateTime(iso)).toMatch(/^Dec 2, \d{1,2}:\d{2} (AM|PM)$/);
  });

  it('newer entries sort after older ones', () => {
    expect(dateTimeValue('2026-12-02T10:00:00Z')).toBeGreaterThan(dateTimeValue('2026-12-02T09:00:00Z'));
  });
});
