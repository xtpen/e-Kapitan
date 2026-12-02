/*
 * Resident requests in Supabase: document requests, problem reports, printing, court bookings
 * and "Visit the hall" appointments.
 * A resident reads and creates only their own (the database checks the linked resident record,
 * so an account staff haven't verified can't send anything). Staff read the ones their access
 * areas cover. Reference numbers (REQ-, INC-, PRT-, CRT-, APT-) come from the database.
 */
import { supabase } from '../supabase';
import type {
  Appointment,
  CourtReservation,
  DocumentRequest,
  IncidentReport,
  PrintRequest,
} from '../../types';

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const opt = <T,>(v: T | null | undefined) => (v === null ? undefined : v);
/** Drop keys whose value is undefined, so an insert leaves those columns to their defaults. */
const clean = <T extends Row>(row: T): Partial<T> =>
  Object.fromEntries(Object.entries(row).filter(([, v]) => v !== undefined)) as Partial<T>;

/* ---------- Document requests ---------- */

export const fromDocument = (r: Row): DocumentRequest => ({
  id: r.id,
  referenceNumber: r.reference_number,
  documentType: r.document_type,
  documentTitle: r.document_title,
  residentId: r.resident_id,
  residentName: r.resident_name,
  purok: r.purok,
  contactNumber: r.contact_number,
  purpose: r.purpose,
  status: r.status,
  submittedAt: r.submitted_at,
  updatedAt: r.updated_at,
  completedAt: opt(r.completed_at),
  fee: Number(r.fee),
  isFreeDueToExemption: r.is_free_due_to_exemption,
  exemptionReason: opt(r.exemption_reason),
  processingMethod: r.processing_method,
  appointmentDate: opt(r.appointment_date),
  appointmentTime: opt(r.appointment_time),
  assignedStaffId: opt(r.assigned_staff_id),
  assignedStaffName: opt(r.assigned_staff_name),
  staffNotes: opt(r.staff_notes),
  verificationCode: r.verification_code,
  rejectionReason: opt(r.rejection_reason),
  requirementsSubmitted: Array.isArray(r.requirements_submitted) ? r.requirements_submitted : [],
});

/** What a resident sends. Fee, title, status and the QR code are set by the database. */
export const toDocumentInsert = (d: DocumentRequest) =>
  clean({
    id: d.id,
    document_type: d.documentType,
    document_title: d.documentTitle,
    resident_id: d.residentId,
    resident_name: d.residentName,
    purok: d.purok,
    contact_number: d.contactNumber,
    purpose: d.purpose,
    fee: d.fee,
    is_free_due_to_exemption: d.isFreeDueToExemption,
    exemption_reason: d.exemptionReason,
    processing_method: d.processingMethod,
    appointment_date: d.appointmentDate || undefined,
    appointment_time: d.appointmentTime,
    requirements_submitted: d.requirementsSubmitted,
  });

/* ---------- Problem reports ---------- */

export const fromIncident = (r: Row): IncidentReport => ({
  id: r.id,
  referenceNumber: r.reference_number,
  category: r.category,
  title: r.title,
  description: r.description,
  location: r.location,
  purok: r.purok,
  incidentDateTime: r.incident_date_time,
  reporterName: r.reporter_name,
  reporterContact: r.reporter_contact,
  isAnonymous: r.is_anonymous,
  status: r.status,
  statusHistory: Array.isArray(r.status_history) ? r.status_history : [],
  assignedTo: opt(r.assigned_to),
  assignedRole: opt(r.assigned_role),
  internalNotes: opt(r.internal_notes),
  resolutionSummary: opt(r.resolution_summary),
  submittedAt: r.submitted_at,
  attachmentPaths: Array.isArray(r.attachment_paths) ? r.attachment_paths : [],
});

/** "2026-12-02 14:30" (the form's local time) → a timestamp the database understands. */
export const localToIso = (value: string) => {
  const d = new Date(value.includes('T') ? value : value.replace(' ', 'T'));
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
};

/** The report as file_report() takes it (guests and residents both use it). */
export const toReportRpc = (i: IncidentReport) => ({
  category: i.category,
  title: i.title,
  description: i.description,
  location: i.location,
  purok: i.purok,
  incident_date_time: localToIso(i.incidentDateTime),
  reporter_name: i.isAnonymous ? '' : i.reporterName,
  reporter_contact: i.isAnonymous ? '' : i.reporterContact,
  is_anonymous: i.isAnonymous,
  attachment_paths: i.attachmentPaths ?? [],
});

/* ---------- Printing ---------- */

export const fromPrint = (r: Row): PrintRequest => ({
  id: r.id,
  referenceNumber: r.reference_number,
  residentId: r.resident_id,
  residentName: r.resident_name,
  fileName: r.file_name,
  filePath: opt(r.file_path),
  pages: r.pages,
  copies: r.copies,
  paperSize: r.paper_size,
  color: r.color,
  sides: r.sides,
  status: r.status,
  submittedAt: r.submitted_at,
  notes: opt(r.notes),
  rejectionReason: opt(r.rejection_reason),
});

export const toPrintInsert = (p: PrintRequest) =>
  clean({
    id: p.id,
    resident_id: p.residentId,
    resident_name: p.residentName,
    file_name: p.fileName,
    file_path: p.filePath,
    pages: p.pages,
    copies: p.copies,
    paper_size: p.paperSize,
    color: p.color,
    sides: p.sides,
    notes: p.notes,
  });

/* ---------- Court bookings ---------- */

export const fromCourt = (r: Row): CourtReservation => ({
  id: r.id,
  referenceNumber: r.reference_number,
  residentId: r.resident_id,
  residentName: r.resident_name,
  date: r.date,
  slotId: r.slot_id,
  activity: r.activity,
  status: r.status,
  submittedAt: r.submitted_at,
  notes: opt(r.notes),
});

export const toCourtInsert = (c: CourtReservation) =>
  clean({ id: c.id, resident_id: c.residentId, resident_name: c.residentName, date: c.date, slot_id: c.slotId, activity: c.activity });

/* ---------- Hall appointments ---------- */

export const fromAppointment = (r: Row): Appointment => ({
  id: r.id,
  referenceNumber: r.reference_number,
  residentId: r.resident_id,
  residentName: r.resident_name,
  contactNumber: r.contact_number,
  serviceTitle: r.service_title,
  date: r.date,
  timeSlot: r.time_slot,
  status: r.status,
});

export const toAppointmentInsert = (a: Appointment) =>
  clean({
    id: a.id,
    resident_id: a.residentId,
    resident_name: a.residentName,
    contact_number: a.contactNumber,
    service_title: a.serviceTitle,
    date: a.date,
    time_slot: a.timeSlot,
  });

/* ---------- Loading ---------- */

export interface Requests {
  documentRequests: DocumentRequest[];
  incidents: IncidentReport[];
  printRequests: PrintRequest[];
  courtReservations: CourtReservation[];
  appointments: Appointment[];
}

const toISODate = (d: Date) => d.toLocaleDateString('en-CA');

/**
 * Everything the signed-in person may see, newest first (up to 1,000 of each).
 * Residents also get the court and hall times other people took, as "taken" placeholders
 * without names, so the calendars can grey them out.
 */
export async function loadRequests(isStaff: boolean): Promise<Requests> {
  if (!supabase) return { documentRequests: [], incidents: [], printRequests: [], courtReservations: [], appointments: [] };
  const db = supabase;
  const read = async <T,>(table: string, map: (r: Row) => T, orderBy = 'submitted_at'): Promise<T[]> => {
    const { data, error } = await db.from(table).select('*').order(orderBy, { ascending: false }).limit(1000);
    if (error) {
      // A table that isn't there yet (migration not run) shouldn't break the rest.
      console.warn(`Could not load ${table}:`, error.message);
      return [];
    }
    return (data ?? []).map(map);
  };

  const [documentRequests, incidents, printRequests, courts, appointments] = await Promise.all([
    read('document_requests', fromDocument),
    read('incident_reports', fromIncident),
    read('print_requests', fromPrint),
    read('court_reservations', fromCourt),
    read('appointments', fromAppointment),
  ]);
  if (isStaff) return { documentRequests, incidents, printRequests, courtReservations: courts, appointments };

  // Residents: add other people's bookings as nameless "taken" entries.
  const from = toISODate(new Date());
  const to = toISODate(new Date(Date.now() + 70 * 86_400_000));
  const [courtTaken, hallTaken] = await Promise.all([
    db.rpc('court_availability', { from_date: from, to_date: to }),
    db.rpc('appointment_availability', { from_date: from, to_date: to }),
  ]);
  const mine = (date: string, key: string, list: { date: string; key: string }[]) => list.some(x => x.date === date && x.key === key);
  const myCourt = courts.map(c => ({ date: c.date, key: c.slotId }));
  const myHall = appointments.filter(a => a.status !== 'cancelled').map(a => ({ date: a.date, key: a.timeSlot }));

  const takenCourt: CourtReservation[] = ((courtTaken.data ?? []) as Row[])
    .filter(t => !mine(t.date, t.slot_id, myCourt))
    .map(t => ({ id: `taken-${t.date}-${t.slot_id}`, referenceNumber: '', residentId: '', residentName: '', date: t.date, slotId: t.slot_id, activity: '', status: t.status, submittedAt: '' }));
  const takenHall: Appointment[] = ((hallTaken.data ?? []) as Row[])
    .filter(t => !mine(t.date, t.time_slot, myHall))
    .map(t => ({ id: `taken-${t.date}-${t.time_slot}`, referenceNumber: '', residentId: '', residentName: '', contactNumber: '', serviceTitle: '', date: t.date, timeSlot: t.time_slot, status: 'confirmed' as const }));

  return { documentRequests, incidents, printRequests, courtReservations: [...courts, ...takenCourt], appointments: [...appointments, ...takenHall] };
}

/** True for the nameless "taken" entries above (never shown as someone's request). */
export const isTakenPlaceholder = (id: string) => id.startsWith('taken-');

/* ---------- Lookups anyone can do (guests too) ---------- */

/** A problem report by its tracking number: status only, no names or staff notes. */
export async function trackReport(ref: string): Promise<IncidentReport | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('track_report', { ref: ref.trim().toUpperCase() });
  const r = (data as Row[] | null)?.[0];
  if (error || !r) return null;
  return {
    id: `tracked-${r.reference_number}`,
    referenceNumber: r.reference_number,
    category: r.category,
    title: r.category,
    description: '',
    location: '',
    purok: '',
    incidentDateTime: r.submitted_at,
    reporterName: '',
    reporterContact: '',
    isAnonymous: true,
    status: r.status,
    statusHistory: [{ status: r.status, updatedAt: r.last_update, updatedBy: '', note: '' }],
    submittedAt: r.submitted_at,
  };
}

/** The code printed on a document: is it real? Only what's printed on it comes back. */
export async function verifyDocument(code: string): Promise<DocumentRequest | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('verify_document', { code: code.trim().toLowerCase() });
  const r = (data as Row[] | null)?.[0];
  if (error || !r) return null;
  return {
    id: `verified-${r.reference_number}`,
    referenceNumber: r.reference_number,
    documentType: 'barangay_clearance',
    documentTitle: r.document_title,
    residentId: '',
    residentName: r.resident_name,
    purok: '',
    contactNumber: '',
    purpose: '',
    status: r.status,
    submittedAt: r.completed_at ?? '',
    updatedAt: r.completed_at ?? '',
    completedAt: r.completed_at ?? undefined,
    fee: 0,
    isFreeDueToExemption: false,
    processingMethod: 'pickup',
    verificationCode: code.trim().toLowerCase(),
    requirementsSubmitted: [],
  };
}
