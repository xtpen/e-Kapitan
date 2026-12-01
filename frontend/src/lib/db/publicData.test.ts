import { describe, expect, it } from 'vitest';
import { fromAnnouncement, fromKnowledge, fromOfficial, fromService, toAnnouncement, toKnowledge, toOfficial, toService } from './publicData';

/* Rows shaped exactly like Supabase returns them (supabase/schema.sql). */
const serviceRow = {
  id: 'barangay_clearance',
  title: 'Barangay Clearance',
  category: 'Clearance',
  description: 'Official clearance.',
  fee: '50.00', // numeric columns arrive as text
  is_free_for_eligible: true,
  eligible_criteria: 'First-time jobseekers',
  processing_time: 'Same day',
  requirements: ['Valid ID', 'Cedula'],
  validity_months: 6,
  available_online: true,
  updated_at: '2026-11-30T08:00:00+00:00',
};

describe('public data: database rows ↔ app records', () => {
  it('reads a service, turning the fee into a number', () => {
    const s = fromService(serviceRow);
    expect(s).toMatchObject({ id: 'barangay_clearance', fee: 50, isFreeForEligible: true, validityMonths: 6, availableOnline: true });
    expect(s.requirements).toEqual(['Valid ID', 'Cedula']);
  });

  it('round-trips a service, and an update only sends what changed', () => {
    const back = toService(fromService(serviceRow));
    expect(back).toMatchObject({ id: 'barangay_clearance', fee: 50, is_free_for_eligible: true, available_online: true });
    expect(toService({ availableOnline: false })).toEqual({ available_online: false });
  });

  it('reads and writes officials', () => {
    const o = fromOfficial({ id: 'u1', name: 'Hon. A', position: 'Barangay Kagawad', committee: 'Health', contact_details: null, status: 'Active (Incumbent)', avatar_url: null });
    expect(o).toMatchObject({ contactDetails: '', avatarUrl: undefined });
    expect(toOfficial({ contactDetails: 'office@sa.gov.ph' })).toEqual({ contact_details: 'office@sa.gov.ph' });
  });

  it('keeps announcement dates as YYYY-MM-DD and saves "All" puroks as everyone', () => {
    const a = fromAnnouncement({ id: 'u2', title: 'T', category: 'Event', content: 'C', date: '2026-12-01', author: 'Sec', is_urgent: false, target_purok: null });
    expect(a.date).toBe('2026-12-01');
    expect(toAnnouncement({ targetPurok: 'All' })).toEqual({ target_purok: null });
  });

  it('reads chatbot answers with their date, and never sends lastUpdated', () => {
    const k = fromKnowledge({ id: 'u3', category: 'Fees', question: 'Q?', answer: 'A.', keywords: null, last_updated: '2026-11-30T10:15:00+00:00' });
    expect(k).toMatchObject({ keywords: [], lastUpdated: '2026-11-30' });
    expect(toKnowledge({ ...k })).not.toHaveProperty('lastUpdated');
  });
});
