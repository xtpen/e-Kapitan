import { describe, expect, it } from 'vitest';
import { DEFAULT_WEIGHTS, byPriority, priorityOf, visitsOn } from './priority';
import type { Appointment, DocumentRequest } from '../types';

const req = (over: Partial<DocumentRequest>): DocumentRequest => ({
  id: 'r',
  referenceNumber: 'REQ-2026-0001',
  documentType: 'barangay_clearance',
  documentTitle: 'Barangay Clearance',
  residentId: 'res-1',
  residentName: 'Juan Dela Cruz',
  purok: 'Purok 1',
  contactNumber: '',
  purpose: 'Employment',
  status: 'submitted',
  submittedAt: '2026-12-10T01:00:00Z',
  updatedAt: '2026-12-10T01:00:00Z',
  fee: 50,
  isFreeDueToExemption: false,
  processingMethod: 'pickup',
  verificationCode: 'x',
  requirementsSubmitted: [],
  ...over,
});

describe('priorityOf', () => {
  it('adds the weights it meets and explains them', () => {
    const p = priorityOf(req({ emergency: 'confirmed', isSenior: true }), DEFAULT_WEIGHTS, false);
    expect(p.score).toBe(80);
    expect(p.text).toBe('Emergency (+50), Senior citizen (+30) = 80');
  });

  it('counts an emergency only once staff confirm it', () => {
    expect(priorityOf(req({ emergency: 'requested', urgentReason: 'Hospital' }), DEFAULT_WEIGHTS, false).score).toBe(0);
    expect(priorityOf(req({ emergency: 'declined' }), DEFAULT_WEIGHTS, false).score).toBe(0);
  });

  it('counts PWD, pregnancy and a hall visit today', () => {
    const p = priorityOf(req({ isPwd: true, isPregnant: true }), DEFAULT_WEIGHTS, true);
    expect(p.score).toBe(80);
    expect(p.reasons.map(r => r.id)).toEqual(['pwd', 'pregnant', 'appointment']);
  });

  it('uses the barangay’s weights and leaves out a zero weight', () => {
    const p = priorityOf(req({ isSenior: true, isPwd: true }), { ...DEFAULT_WEIGHTS, senior: 40, pwd: 0 }, false);
    expect(p.text).toBe('Senior citizen (+40) = 40');
  });

  it('gives finished requests no priority', () => {
    expect(priorityOf(req({ status: 'completed', isSenior: true }), DEFAULT_WEIGHTS, false).score).toBe(0);
    expect(priorityOf(req({ status: 'rejected', emergency: 'confirmed' }), DEFAULT_WEIGHTS, false).text).toBe('');
  });

  it('is empty when nothing applies', () => {
    expect(priorityOf(req({}), DEFAULT_WEIGHTS, false)).toEqual({ score: 0, reasons: [], text: '' });
  });
});

describe('byPriority', () => {
  it('puts the highest score first, then the earliest', () => {
    const list = [
      req({ id: 'a', submittedAt: '2026-12-10T01:00:00Z' }),
      req({ id: 'b', submittedAt: '2026-12-10T03:00:00Z', isSenior: true }),
      req({ id: 'c', submittedAt: '2026-12-10T02:00:00Z', isPwd: true }),
      req({ id: 'd', submittedAt: '2026-12-10T00:30:00Z' }),
    ];
    const score = (d: DocumentRequest) => priorityOf(d, DEFAULT_WEIGHTS, false).score;
    expect([...list].sort(byPriority(score, s => Date.parse(s))).map(d => d.id)).toEqual(['c', 'b', 'd', 'a']);
  });
});

describe('visitsOn', () => {
  it('lists residents with a hall visit that day, not cancelled ones', () => {
    const a = (residentId: string, date: string, status: Appointment['status']): Appointment => ({
      id: residentId + date, residentId, residentName: '', contactNumber: '', serviceTitle: '', date, timeSlot: '', status, referenceNumber: '',
    });
    const set = visitsOn([a('r1', '2026-12-10', 'confirmed'), a('r2', '2026-12-10', 'cancelled'), a('r3', '2026-12-11', 'confirmed')], '2026-12-10');
    expect([...set]).toEqual(['r1']);
  });
});
