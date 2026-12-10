import { describe, expect, it } from 'vitest';
import { fromCourt, fromDocument, isTakenPlaceholder, localToIso, toCourtInsert, toDocumentInsert, toReportRpc } from './requests';
import type { IncidentReport } from '../../types';

describe('requests: database rows ↔ app records', () => {
  it('reads a document request, with the fee as a number and missing values left out', () => {
    const d = fromDocument({
      id: 'd1', reference_number: 'REQ-2026-0001', document_type: 'barangay_clearance', document_title: 'Barangay Clearance',
      resident_id: 'r1', resident_name: 'Vera Cruz', purok: 'Purok 1 - Centro', contact_number: '', purpose: 'Employment',
      status: 'submitted', submitted_at: '2026-12-02T08:00:00Z', updated_at: '2026-12-02T08:00:00Z', completed_at: null,
      fee: '50.00', is_free_due_to_exemption: false, exemption_reason: null, processing_method: 'pickup',
      appointment_date: null, appointment_time: null, assigned_staff_id: null, assigned_staff_name: null, staff_notes: null,
      verification_code: 'abc', rejection_reason: null, requirements_submitted: [{ name: 'Valid ID', submitted: true, verified: false }],
    });
    expect(d).toMatchObject({ referenceNumber: 'REQ-2026-0001', fee: 50, completedAt: undefined, staffNotes: undefined });
    expect(d.requirementsSubmitted).toHaveLength(1);
  });

  it('sends only what a resident fills in (the database sets the number, status and QR code)', () => {
    const row = toDocumentInsert({
      id: 'd1', referenceNumber: 'Saving…', documentType: 'barangay_clearance', documentTitle: 'Barangay Clearance', residentId: 'r1',
      residentName: 'Vera', purok: 'Purok 1 - Centro', contactNumber: '', purpose: 'Work', status: 'submitted', submittedAt: '', updatedAt: '',
      fee: 50, isFreeDueToExemption: false, processingMethod: 'pickup', appointmentDate: '', verificationCode: '', requirementsSubmitted: [],
    });
    expect(row).not.toHaveProperty('reference_number');
    expect(row).not.toHaveProperty('status');
    expect(row).not.toHaveProperty('verification_code');
    expect(row).not.toHaveProperty('appointment_date'); // blank date means none
    expect(row).not.toHaveProperty('urgent_reason'); // not urgent
    expect(row).not.toHaveProperty('emergency'); // the database decides
    expect(row).not.toHaveProperty('is_senior');
  });

  it('reads the priority details, and sends the resident’s urgent reason', () => {
    const d = fromDocument({ id: 'd2', fee: '0', requirements_submitted: [], is_senior: true, is_pwd: false, is_pregnant: false, urgent_reason: 'Hospital admission', emergency: 'requested' });
    expect(d).toMatchObject({ isSenior: true, isPwd: false, urgentReason: 'Hospital admission', emergency: 'requested' });
    // Before migrations/012 runs, the columns are missing: nothing counts.
    expect(fromDocument({ id: 'd3', fee: '0' })).toMatchObject({ isSenior: false, emergency: 'none', urgentReason: undefined });
    const row = toDocumentInsert({ ...d, urgentReason: 'Hospital admission' });
    expect(row.urgent_reason).toBe('Hospital admission');
  });

  it('round-trips a court booking', () => {
    const c = fromCourt({ id: 'c1', reference_number: 'CRT-2026-0001', resident_id: 'r1', resident_name: 'Vera', date: '2026-12-14', slot_id: '16-18', activity: 'Practice', status: 'pending', submitted_at: 'x', notes: null });
    expect(toCourtInsert(c)).toEqual({ id: 'c1', resident_id: 'r1', resident_name: 'Vera', date: '2026-12-14', slot_id: '16-18', activity: 'Practice' });
  });

  it('turns the form’s local date and time into a timestamp', () => {
    expect(localToIso('2026-12-01 22:00')).toBe(new Date('2026-12-01T22:00').toISOString());
    expect(() => new Date(localToIso('not a date'))).not.toThrow();
  });

  it('an anonymous report sends no name or contact', () => {
    const report = { category: 'Noise Disturbance', title: 't', description: 'd', location: 'l', purok: 'p', incidentDateTime: '2026-12-01 22:00', reporterName: 'Vera', reporterContact: '0917', isAnonymous: true } as IncidentReport;
    expect(toReportRpc(report)).toMatchObject({ reporter_name: '', reporter_contact: '', is_anonymous: true });
  });

  it('recognises the nameless "taken" calendar entries', () => {
    expect(isTakenPlaceholder('taken-2026-12-14-16-18')).toBe(true);
    expect(isTakenPlaceholder('c1')).toBe(false);
  });
});
