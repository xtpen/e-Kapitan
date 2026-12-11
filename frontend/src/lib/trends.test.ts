import { describe, expect, it } from 'vitest';
import type { Appointment, DocumentRequest, IncidentReport } from '../types';
import { concernTrends, hallHours, isRising, median, monthly, processingTimes, seasonal, visitTime, workload } from './trends';

const t = (s: string) => new Date(s).getTime();
const doc = (over: Partial<DocumentRequest>): DocumentRequest =>
  ({ id: Math.random().toString(), documentTitle: 'Barangay Clearance', status: 'submitted', submittedAt: '2026-09-01 09:00 AM', updatedAt: '2026-09-01 09:00 AM', ...over }) as DocumentRequest;
const rep = (over: Partial<IncidentReport>): IncidentReport =>
  ({ id: Math.random().toString(), category: 'Noise Disturbance', status: 'received', statusHistory: [], submittedAt: '2026-09-01 09:00 AM', ...over }) as IncidentReport;
const visit = (date: string, timeSlot: string, status: Appointment['status'] = 'confirmed') => ({ date, timeSlot, status }) as Appointment;
const ALL = { start: null, end: null };

describe('median', () => {
  it('handles odd, even and empty lists', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
  });
});

describe('monthly', () => {
  it('fills empty months between records', () => {
    const m = monthly([doc({ submittedAt: '2026-07-03 10:00' }), doc({ submittedAt: '2026-09-03 10:00' })], [rep({ submittedAt: '2026-09-04 10:00' })], ALL, t('2026-09-30'));
    expect(m.map((x) => [x.key, x.documents, x.reports])).toEqual([['2026-07', 1, 0], ['2026-08', 0, 0], ['2026-09', 1, 1]]);
  });
  it('keeps to the range', () => {
    const range = { start: t('2026-09-01T00:00'), end: t('2026-10-01T00:00') };
    expect(monthly([doc({ submittedAt: '2026-08-31 10:00' }), doc({ submittedAt: '2026-09-02 10:00' })], [], range, t('2026-12-11')).map((x) => x.key)).toEqual(['2026-09']);
  });
});

describe('hallHours', () => {
  it('counts visits by their start time and pickups, not cancelled visits or online requests', () => {
    expect(new Date(visitTime(visit('2026-09-07', '01:30 PM - 02:30 PM'))).getHours()).toBe(13);
    const h = hallHours(
      [visit('2026-09-07', '09:00 AM - 10:00 AM'), visit('2026-09-07', '09:30 AM - 10:30 AM'), visit('2026-09-08', '09:00 AM - 10:00 AM', 'cancelled')],
      [doc({ status: 'completed', completedAt: '2026-09-08 02:10 PM' }), doc({ status: 'submitted', submittedAt: '2026-09-08 11:00 PM' })],
      ALL,
    );
    expect(h.total).toBe(3);
    expect(h.busiestHour).toBe('9 AM');
    expect(h.busiestDay).toBe('Mon');
    expect(h.byDay).toHaveLength(5);
    expect(h.byHour[0].label).toBe('8 AM');
  });
});

describe('processingTimes', () => {
  it('uses the approval time, median per document, slowest first', () => {
    const p = processingTimes(
      [
        doc({ submittedAt: '2026-09-01 09:00 AM', issuedAt: '2026-09-02T09:00:00' }),
        doc({ submittedAt: '2026-09-01 09:00 AM', issuedAt: '2026-09-04T09:00:00' }),
        doc({ documentTitle: 'Certificate of Residency', submittedAt: '2026-09-01 09:00 AM', status: 'completed', updatedAt: '2026-09-06 09:00 AM' }),
        doc({ submittedAt: '2026-09-01 09:00 AM', status: 'under_review' }),
      ],
      ALL,
    );
    expect(p.rows.map((r) => [r.label, r.count, r.median])).toEqual([['Certificate of Residency', 1, 5], ['Barangay Clearance', 2, 2]]);
    expect(p.overall).toBe(3);
  });
});

describe('workload', () => {
  it('counts documents, reports, open cases and days to resolve per person', () => {
    const w = workload(
      [doc({ assignedStaffName: 'Ana' }), doc({ assignedStaffName: 'Ana' })],
      [
        rep({ assignedTo: 'Lim (Kagawad)', status: 'in_progress' }),
        rep({ assignedTo: 'Lim (Kagawad)', status: 'resolved', submittedAt: '2026-09-01 09:00 AM', statusHistory: [{ status: 'resolved', updatedAt: '2026-09-05 09:00 AM', updatedBy: 'x', note: '' }] }),
      ],
      ALL,
    );
    expect(w).toEqual([
      { name: 'Lim (Kagawad)', documents: 0, reports: 2, open: 1, resolved: 1, medianDays: 4 },
      { name: 'Ana', documents: 2, reports: 0, open: 0, resolved: 0, medianDays: null },
    ]);
  });
});

describe('workload names', () => {
  it('counts one person once, with or without the role in brackets', () => {
    const w = workload([doc({ assignedStaffName: 'Elena Ramos' }), doc({ assignedStaffName: 'Elena Ramos (Records)' })], [], ALL);
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ name: 'Elena Ramos (Records)', documents: 2 });
  });
});

describe('concernTrends', () => {
  it('compares with the same length of time just before', () => {
    const range = { start: t('2026-09-01T00:00'), end: t('2026-10-01T00:00') };
    const reps = [
      ...Array.from({ length: 4 }, () => rep({ category: 'Drainage / Flooding', submittedAt: '2026-09-10 10:00' })),
      rep({ category: 'Drainage / Flooding', submittedAt: '2026-08-15 10:00' }),
      rep({ category: 'Noise Disturbance', submittedAt: '2026-09-12 10:00' }),
      rep({ category: 'Noise Disturbance', submittedAt: '2026-08-12 10:00' }),
    ];
    const c = concernTrends(reps, range);
    expect(c[0]).toEqual({ category: 'Drainage / Flooding', count: 4, before: 1, rising: true });
    expect(c[1]).toEqual({ category: 'Noise Disturbance', count: 1, before: 1, rising: false });
    expect(concernTrends(reps, ALL)[0].before).toBeNull();
  });
  it('needs a real jump to call it rising', () => {
    expect(isRising(3, 0)).toBe(true);
    expect(isRising(2, 0)).toBe(false);
    expect(isRising(12, 10)).toBe(false);
    expect(isRising(15, 10)).toBe(true);
  });
});

describe('seasonal', () => {
  it('waits for a year of records', () => {
    expect(seasonal([rep({ submittedAt: '2026-01-01 10:00' }), rep({ submittedAt: '2026-09-01 10:00' })])).toBeNull();
  });
  it('averages per month in the rainy and dry seasons', () => {
    const reps = [
      rep({ category: 'Drainage / Flooding', submittedAt: '2025-07-01 10:00' }),
      rep({ category: 'Drainage / Flooding', submittedAt: '2025-08-01 10:00' }),
      rep({ category: 'Drainage / Flooding', submittedAt: '2025-08-02 10:00' }),
      rep({ category: 'Noise Disturbance', submittedAt: '2026-01-05 10:00' }),
      rep({ category: 'Noise Disturbance', submittedAt: '2026-07-20 10:00' }),
    ];
    // Jul 2025 to Jul 2026, quiet months included: 7 rainy months (Jul-Nov 2025, Jun-Jul 2026), 6 dry.
    expect(seasonal(reps)).toEqual([
      { category: 'Drainage / Flooding', rainy: 0.4, dry: 0 },
      { category: 'Noise Disturbance', rainy: 0.1, dry: 0.2 },
    ]);
  });
});
