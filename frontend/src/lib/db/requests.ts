/*
 * Resident requests in Supabase: document requests, problem reports, printing, court bookings
 * and "Visit the hall" appointments.
 * A resident reads and creates only their own (the database checks the linked resident record,
 * so an account staff haven't verified can't send anything). Staff read the ones their access
 * areas cover. Reference numbers (REQ-, INC-, PRT-, CRT-, APT-) come from the database.
 */
import { supabase } from '../supabase';
import type { CheckResult } from '../docHash';
import { DEFAULT_ROLE_MAP, FULL_CASELOAD, type RoleMap } from '../assignment';
import type {
  Appointment,
  CourtReservation,
  DocumentRequest,
  IncidentCategory,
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
  residentNote: opt(r.resident_note),
  verificationCode: r.verification_code,
  issuedAt: opt(r.issued_at),
  documentHash: opt(r.document_hash),
  rejectionReason: opt(r.rejection_reason),
  requirementsSubmitted: Array.isArray(r.requirements_submitted) ? r.requirements_submitted : [],
  isSenior: !!r.is_senior,
  isPwd: !!r.is_pwd,
  isPregnant: !!r.is_pregnant,
  urgentReason: opt(r.urgent_reason),
  emergency: r.emergency ?? 'none',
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
    // Senior/PWD and the emergency state are set by the database (migrations/012).
    urgent_reason: d.urgentReason || undefined,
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
  resolutionSummary: opt(r.resolution_summary),
  submittedAt: r.submitted_at,
  attachmentPaths: Array.isArray(r.attachment_paths) ? r.attachment_paths : [],
  // Screening (migrations/015). Before it runs, these columns are missing and stay undefined.
  urgency: opt(r.urgency),
  ruleUrgency: opt(r.rule_urgency),
  matchedKeywords: Array.isArray(r.matched_keywords) ? r.matched_keywords : undefined,
  aiCategory: opt(r.ai_category),
  aiUrgency: opt(r.ai_urgency),
  relatedReportId: opt(r.related_report_id),
  // Task assignment (migrations/016).
  assignedOfficialId: opt(r.assigned_official_id),
  recommendedOfficialId: opt(r.recommended_official_id),
  similarity: r.similarity == null ? undefined : Number(r.similarity),
  screenedAt: opt(r.screened_at),
  isGuest: r.reporter_profile_id === null,
});

/** What a staff browser saves after the AI and similarity checks (the database sets the final level). */
export const toScreeningUpdate = (s: { aiCategory?: string; aiUrgency?: string; relatedReportId?: string; similarity?: number }) => ({
  ai_category: s.aiCategory ?? null,
  ai_urgency: s.aiUrgency ?? null,
  related_report_id: s.relatedReportId ?? null,
  similarity: s.similarity == null ? null : Math.round(s.similarity * 1000) / 1000,
  screened_at: new Date().toISOString(),
});

/** The keyword lists (migrations/015). Anyone can read them. null: not available (migration not run). */
export async function loadReportKeywords(): Promise<{ phrase: string; level: 'urgent' | 'high' }[] | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('report_keywords').select('phrase, level').order('phrase');
  if (error || !data?.length) return null;
  return data as { phrase: string; level: 'urgent' | 'high' }[];
}

/** Who handles each kind of report, and the full caseload (migrations/016). Null before it runs, or for non-staff. */
export async function loadReportRoles(): Promise<{ roles: RoleMap; caseload: number } | null> {
  if (!supabase) return null;
  const [{ data, error }, settings] = await Promise.all([
    supabase.from('report_roles').select('category, primary_roles, related_roles'),
    supabase.from('assignment_settings').select('full_caseload').maybeSingle(),
  ]);
  if (error || !data?.length) return null;
  const map: RoleMap = { ...DEFAULT_ROLE_MAP };
  for (const r of data as { category: IncidentCategory; primary_roles: string[]; related_roles: string[] }[]) {
    if (r.category in map) map[r.category] = { primary: r.primary_roles ?? [], related: r.related_roles ?? [] };
  }
  return { roles: map, caseload: settings.data?.full_caseload ?? FULL_CASELOAD };
}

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
  /** Tables that couldn't be loaded (shown to the person, never silently empty). */
  failed: string[];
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
  if (!supabase) return { failed: [], documentRequests: [], incidents: [], printRequests: [], courtReservations: [], appointments: [] };
  const db = supabase;
  const failed: string[] = [];
  const read = async <T,>(table: string, map: (r: Row) => T, orderBy = 'submitted_at'): Promise<T[]> => {
    // PostgREST caps responses at 1,000 rows, so read in pages (up to 5,000 rows).
    const all: Row[] = [];
    for (let from = 0; from < 5000; from += 1000) {
      const { data, error } = await db.from(table).select('*').order(orderBy, { ascending: false }).order('id').range(from, from + 999);
      if (error) {
        console.warn(`Could not load ${table}:`, error.message);
        failed.push(table);
        return all.map(map);
      }
      const page = (data ?? []) as Row[];
      all.push(...page);
      if (page.length < 1000) break;
    }
    return all.map(map);
  };

  const [documentRequests, incidents, printRequests, courts, appointments] = await Promise.all([
    read('document_requests', fromDocument),
    read('incident_reports', fromIncident),
    read('print_requests', fromPrint),
    read('court_reservations', fromCourt),
    read('appointments', fromAppointment),
  ]);
  if (isStaff) {
    // Private staff notes on reports live in their own staff-only table (migrations/011). Staff
    // without "complaints" access get no rows back, which is right.
    const { data: notes, error } = await db.from('incident_report_notes').select('report_id, note');
    if (error) {
      console.warn('Could not load incident_report_notes:', error.message);
      failed.push('incident_report_notes');
    } else {
      const byReport = new Map((notes ?? []).map((n: Row) => [n.report_id as string, n.note as string]));
      incidents.forEach(i => {
        const note = byReport.get(i.id);
        if (note) i.internalNotes = note;
      });
    }
    return { failed, documentRequests, incidents, printRequests, courtReservations: courts, appointments };
  }

  // Residents: add other people's bookings as nameless "taken" entries.
  const from = toISODate(new Date());
  const to = toISODate(new Date(Date.now() + 70 * 86_400_000));
  const [courtTaken, hallTaken] = await Promise.all([
    db.rpc('court_availability', { from_date: from, to_date: to }),
    db.rpc('appointment_availability', { from_date: from, to_date: to }),
  ]);
  if (courtTaken.error) {
    console.warn('Could not load court_availability:', courtTaken.error.message);
    failed.push('court_availability');
  }
  if (hallTaken.error) {
    console.warn('Could not load appointment_availability:', hallTaken.error.message);
    failed.push('appointment_availability');
  }
  const mine = (date: string, key: string, list: { date: string; key: string }[]) => list.some(x => x.date === date && x.key === key);
  const myCourt = courts.filter(c => c.status !== 'cancelled' && c.status !== 'declined').map(c => ({ date: c.date, key: c.slotId }));
  const myHall = appointments.filter(a => a.status !== 'cancelled').map(a => ({ date: a.date, key: a.timeSlot }));

  const takenCourt: CourtReservation[] = ((courtTaken.data ?? []) as Row[])
    .filter(t => !mine(t.date, t.slot_id, myCourt))
    .map(t => ({ id: `taken-${t.date}-${t.slot_id}`, referenceNumber: '', residentId: '', residentName: '', date: t.date, slotId: t.slot_id, activity: '', status: t.status, submittedAt: '' }));
  const takenHall: Appointment[] = ((hallTaken.data ?? []) as Row[])
    .filter(t => !mine(t.date, t.time_slot, myHall))
    .map(t => ({ id: `taken-${t.date}-${t.time_slot}`, referenceNumber: '', residentId: '', residentName: '', contactNumber: '', serviceTitle: '', date: t.date, timeSlot: t.time_slot, status: 'confirmed' as const }));

  return { failed, documentRequests, incidents, printRequests, courtReservations: [...courts, ...takenCourt], appointments: [...appointments, ...takenHall] };
}

/** True for the nameless "taken" entries above (never shown as someone's request). */
export const isTakenPlaceholder = (id: string) => id.startsWith('taken-');

/* ---------- Lookups anyone can do (guests too) ---------- */

/** A problem report by its tracking number: status only, no names or staff notes. */
export async function trackReport(ref: string): Promise<IncidentReport | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('track_report', { ref: ref.trim().toUpperCase() });
  if (error) throw new Error(error.message);
  const r = (data as Row[] | null)?.[0];
  if (!r) return null;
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

/** Any request by its tracking number (REQ-, PRT-, CRT-, APT-): what it is and its stage. No names. */
export interface TrackedRequest {
  referenceNumber: string;
  kind: 'document' | 'printing' | 'court' | 'appointment';
  what: string;
  status: string;
  submittedAt: string;
  lastUpdate: string;
}
export async function trackRequest(ref: string): Promise<TrackedRequest | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('track_request', { ref: ref.trim().toUpperCase() });
  // A database without migrations/011 has no track_request yet: same as "not found", not "offline".
  if (error?.code === 'PGRST202' || /could not find the function/i.test(error?.message ?? '')) return null;
  if (error) throw new Error(error.message);
  const r = (data as Row[] | null)?.[0];
  if (!r) return null;
  return { referenceNumber: r.reference_number, kind: r.kind, what: r.what, status: r.status, submittedAt: r.submitted_at, lastUpdate: r.last_update };
}

/** Save the private staff note on a report (staff with "complaints" access only). */
export async function saveReportNote(reportId: string, note: string): Promise<{ error: { message: string } | null }> {
  if (!supabase) return { error: null };
  const { error } = await supabase.from('incident_report_notes').upsert({ report_id: reportId, note, updated_at: new Date().toISOString() });
  return { error };
}

export type Verification = { result: CheckResult; doc?: DocumentRequest } | null;

/**
 * Is the document real? The database recomputes the SHA-256 hash from the stored record and compares
 * it with the stored hash and, when the QR code was scanned, the hash in the link (migrations/014).
 * Only what's printed on the document comes back, and only for a valid one. null: no such code.
 */
export async function verifyDocument(code: string, qrHash?: string): Promise<Verification> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('verify_document', { code: code.trim().toLowerCase(), qr_hash: qrHash ?? null });
  if (error) throw new Error(error.message);
  const r = (data as Row[] | null)?.[0];
  if (!r) return null;
  if (r.result !== 'valid') return { result: r.result };
  const doc: DocumentRequest = {
    id: `verified-${r.reference_number}`,
    referenceNumber: r.reference_number,
    documentType: (r.document_type || 'barangay_clearance') as DocumentRequest['documentType'],
    documentTitle: r.document_title,
    residentId: '',
    residentName: r.resident_name,
    purok: r.purok ?? '',
    contactNumber: '',
    purpose: r.purpose ?? '',
    status: 'approved',
    submittedAt: r.issued_at,
    updatedAt: r.issued_at,
    issuedAt: r.issued_at,
    fee: 0,
    isFreeDueToExemption: false,
    processingMethod: 'pickup',
    verificationCode: code.trim().toLowerCase(),
    requirementsSubmitted: [],
  };
  return { result: 'valid', doc };
}
