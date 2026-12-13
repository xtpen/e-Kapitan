/*
 * Priority on the staff Requests list (Chapter 3, "Queue Prioritization with Explanation").
 * score = sum of the weights of the criteria a request meets. Highest score first; equal scores
 * keep the order they came in (earliest first). Every score comes with its reasons, so staff can
 * see why a request is on top, e.g. "Emergency (+50), Senior citizen (+30) = 80".
 *
 * Where each criterion comes from:
 *   emergency   the resident gave a reason, and a staff member confirmed it
 *   senior      the resident record (marked senior, or 60 or older; RA 9994)
 *   pwd         the resident record (RA 10754)
 *   pregnant    marked by staff
 *   appointment the resident booked a hall visit for today
 */
import type { Appointment, DocumentRequest, RequestStatus } from '../types';

export type Criterion = 'emergency' | 'senior' | 'pwd' | 'pregnant' | 'appointment';
export type Weights = Record<Criterion, number>;

/** Table 3.8. The barangay can change them (stored in priority_weights). */
export const DEFAULT_WEIGHTS: Weights = { emergency: 50, senior: 30, pwd: 30, pregnant: 30, appointment: 20 };

export const CRITERIA: { id: Criterion; label: string }[] = [
  { id: 'emergency', label: 'Emergency' },
  { id: 'senior', label: 'Senior citizen' },
  { id: 'pwd', label: 'Person with disability' },
  { id: 'pregnant', label: 'Pregnant' },
  { id: 'appointment', label: 'Hall visit today' },
];

/** Requests staff still have work on. Finished ones get no priority. */
const OPEN: RequestStatus[] = ['submitted', 'under_review', 'returned', 'approved', 'ready_for_release'];
export const isOpen = (d: DocumentRequest) => OPEN.includes(d.status);

export interface Priority {
  score: number;
  reasons: { id: Criterion; label: string; weight: number }[];
  /** e.g. "Emergency (+50), Senior citizen (+30) = 80"; empty when nothing applies. */
  text: string;
}

/** Hall visits booked for that day, by resident (cancelled ones don't count). */
export const visitsOn = (appointments: Appointment[], day: string) =>
  new Set(appointments.filter(a => a.date === day && a.status !== 'cancelled').map(a => a.residentId));

export function priorityOf(d: DocumentRequest, weights: Weights, visitToday: boolean): Priority {
  if (!isOpen(d)) return { score: 0, reasons: [], text: '' };
  const met: Record<Criterion, boolean> = {
    emergency: d.emergency === 'confirmed',
    senior: !!d.isSenior,
    pwd: !!d.isPwd,
    pregnant: !!d.isPregnant,
    appointment: visitToday,
  };
  const reasons = CRITERIA.filter(c => met[c.id] && weights[c.id] > 0).map(c => ({ ...c, weight: weights[c.id] }));
  const score = reasons.reduce((sum, r) => sum + r.weight, 0);
  const text = reasons.length ? `${reasons.map(r => `${r.label} (+${r.weight})`).join(', ')} = ${score}` : '';
  return { score, reasons, text };
}

/**
 * Highest score first; equal scores by earliest submission. `time` turns submittedAt into a
 * number (the list uses dateTimeValue, which also reads the demo's "Sep 9, 2026, 10:15 AM").
 */
export function byPriority<T extends { submittedAt: string }>(score: (x: T) => number, time: (iso: string) => number) {
  return (a: T, b: T) => score(b) - score(a) || time(a.submittedAt) - time(b.submittedAt);
}
