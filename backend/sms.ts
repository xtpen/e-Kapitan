/*
 * Optional SMS through Semaphore (https://semaphore.co), a Philippine SMS gateway.
 *
 * Off unless the server has SEMAPHORE_API_KEY and staff with management access turned it on in
 * the app (barangay_settings 'sms_enabled'). The app only says WHICH request or report changed;
 * this file reads the record with the staff member's own sign-in (so the database's access rules
 * apply), picks the number, writes the text and sends it. Nobody can make the server text an
 * arbitrary number or message.
 *
 * What gets texted (in-app notifications cover every other step, for free):
 *   - document requests: ready to claim, returned for a correction, not approved
 *   - reports: hearing scheduled, resolved, dismissed
 *   - the assigned official, when a high or urgent report is given to them
 * Residents only get texts if they turned them on (sms_optins). Guests never do.
 * Texts carry a reference number and no names or report details. Each one is logged first in
 * sms_log, whose unique (kind, ref_id, ref_status) means a status is texted once at most.
 */

export type SmsKind = 'request' | 'report' | 'assigned';

export const REQUEST_TEXTS: Record<string, string> = {
  ready_for_release: 'is ready to claim at the barangay hall. Please bring a valid ID.',
  returned: 'needs a correction. Open e-Kapitan to see what to fix.',
  rejected: 'was not approved. Open e-Kapitan to see the reason.',
};
export const REPORT_TEXTS: Record<string, string> = {
  hearing_scheduled: 'has a hearing scheduled. Open e-Kapitan for the date and time.',
  resolved: 'has been resolved. Open e-Kapitan for the details.',
  dismissed: 'was closed. Open e-Kapitan to see why.',
};

/** Any way a Philippine mobile number is written (0917 123 4567, +63 917-123-4567, 639171234567) → 09171234567, else null. */
export const normalizeMobile = (raw: string | null | undefined): string | null => {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (/^09\d{9}$/.test(digits)) return digits;
  if (/^639\d{9}$/.test(digits)) return `0${digits.slice(2)}`;
  if (/^9\d{9}$/.test(digits)) return `0${digits}`;
  return null;
};

/** The first mobile number found in free text, such as an official's contact details. */
export const findMobile = (text: string | null | undefined): string | null => {
  const m = String(text ?? '').match(/(?:\+?63|0)[\s-]?9\d{2}[\s-]?\d{3}[\s-]?\d{4}/);
  return m ? normalizeMobile(m[0]) : null;
};

/** 0917•••4567: enough to recognise in the log, not enough to reuse. */
export const maskMobile = (n: string) => `${n.slice(0, 4)}•••${n.slice(-4)}`;

const head = (place: string) => `Brgy ${place}:`;

export const requestText = (place: string, reference: string, status: string) =>
  REQUEST_TEXTS[status] ? `${head(place)} Your request ${reference} ${REQUEST_TEXTS[status]}` : null;

export const reportText = (place: string, reference: string, status: string) =>
  REPORT_TEXTS[status] ? `${head(place)} Your report ${reference} ${REPORT_TEXTS[status]}` : null;

export const assignedText = (place: string, reference: string, category: string, urgency: string) =>
  urgency === 'high' || urgency === 'urgent'
    ? `${head(place)} ${urgency === 'urgent' ? 'URGENT' : 'High priority'} report ${reference} (${category}) was assigned to you. Open e-Kapitan for details.`
    : null;

export const testText = (place: string) => `${head(place)} Test message from e-Kapitan. Text messages are working.`;

/* --------------------------------------------------------------------------------------------- */

type Rest = (path: string, init?: { method?: string; body?: unknown; prefer?: string }) => Promise<{ ok: boolean; status: number; data: any }>;

/** Calls Supabase's REST API as the signed-in staff member, so row-level security applies. */
export const restAs = (url: string, anonKey: string, token: string, fetchImpl: typeof fetch = fetch): Rest => async (path, init = {}) => {
  const res = await fetchImpl(`${url}/rest/v1/${path}`, {
    method: init.method ?? 'GET',
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.prefer ? { Prefer: init.prefer } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(10_000),
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { ok: res.ok, status: res.status, data };
};

export type Outcome = { sent: boolean; reason?: string };

/** Sends one text through Semaphore. Throws with Semaphore's message on failure. */
export const sendSemaphore = async (apiKey: string, sender: string, number: string, message: string, fetchImpl: typeof fetch = fetch) => {
  const body = new URLSearchParams({ apikey: apiKey, number, message });
  if (sender) body.set('sendername', sender);
  const res = await fetchImpl('https://api.semaphore.co/api/v4/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
    signal: AbortSignal.timeout(15_000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Semaphore ${res.status}: ${text.slice(0, 200)}`);
  let data: any = null;
  try {
    data = JSON.parse(text);
  } catch {
    /* keep null */
  }
  // Semaphore answers 200 with a list of messages; a "Failed" status there is still a failure.
  const first = Array.isArray(data) ? data[0] : data;
  if (first && typeof first.status === 'string' && /fail|refund/i.test(first.status)) throw new Error(`Semaphore: ${first.status}`);
  return first;
};

/** Logs the text first (which also stops a second text for the same status), then sends it. */
const logAndSend = async (
  db: Rest,
  send: (number: string, message: string) => Promise<unknown>,
  row: { kind: string; ref_id: string; ref_status: string; reference: string },
  number: string,
  message: string,
  userId: string,
): Promise<Outcome> => {
  const logged = await db('sms_log?select=id', {
    method: 'POST',
    body: { ...row, to_masked: maskMobile(number), sent_by: userId },
    prefer: 'return=representation',
  });
  if (!logged.ok) {
    if (logged.status === 409) return { sent: false, reason: 'Already texted for this step.' };
    return { sent: false, reason: logged.status === 403 || logged.status === 401 ? 'Not allowed.' : `Could not log the text (${logged.status}).` };
  }
  const id = Array.isArray(logged.data) ? logged.data[0]?.id : logged.data?.id;
  try {
    await send(number, message);
    await db(`sms_log?id=eq.${id}`, { method: 'PATCH', body: { state: 'sent' } });
    return { sent: true };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    await db(`sms_log?id=eq.${id}`, { method: 'PATCH', body: { state: 'failed', error: error.slice(0, 300) } });
    return { sent: false, reason: 'Semaphore did not send it.' };
  }
};

export const smsEnabled = async (db: Rest) => {
  const r = await db('barangay_settings?key=eq.sms_enabled&select=value');
  return r.ok && Array.isArray(r.data) && r.data[0]?.value === 'true';
};

const uuidLike = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f-]{36}$/i.test(s);

/** Texts whoever should hear about this request or report, if anyone. Never throws for "nothing to send". */
export const notify = async (
  db: Rest,
  send: (number: string, message: string) => Promise<unknown>,
  place: string,
  kind: SmsKind,
  id: unknown,
  userId: string,
): Promise<Outcome> => {
  if (!uuidLike(id)) return { sent: false, reason: 'Unknown record.' };
  if (!(await smsEnabled(db))) return { sent: false, reason: 'Text messages are turned off.' };

  // Whether a signed-in resident turned texts on.
  const optedIn = async (profileId: string | null | undefined) => {
    if (!profileId) return false;
    const r = await db(`sms_optins?profile_id=eq.${profileId}&select=opted_in`);
    return r.ok && Array.isArray(r.data) && r.data[0]?.opted_in === true;
  };

  if (kind === 'request') {
    const r = await db(`document_requests?id=eq.${id}&select=reference_number,status,contact_number,resident_id`);
    const req = r.ok && Array.isArray(r.data) ? r.data[0] : null;
    if (!req) return { sent: false, reason: 'Request not found.' };
    const message = requestText(place, req.reference_number, req.status);
    if (!message) return { sent: false, reason: 'No text for this step.' };
    const p = await db(`profiles?resident_id=eq.${req.resident_id}&select=id`);
    const profileId = p.ok && Array.isArray(p.data) ? p.data[0]?.id : null;
    if (!(await optedIn(profileId))) return { sent: false, reason: 'The resident did not turn on texts.' };
    const number = normalizeMobile(req.contact_number);
    if (!number) return { sent: false, reason: 'No mobile number on the request.' };
    return logAndSend(db, send, { kind, ref_id: id, ref_status: req.status, reference: req.reference_number }, number, message, userId);
  }

  const r = await db(`incident_reports?id=eq.${id}&select=reference_number,status,category,urgency,reporter_contact,reporter_profile_id,assigned_official_id`);
  const rep = r.ok && Array.isArray(r.data) ? r.data[0] : null;
  if (!rep) return { sent: false, reason: 'Report not found.' };

  if (kind === 'report') {
    const message = reportText(place, rep.reference_number, rep.status);
    if (!message) return { sent: false, reason: 'No text for this step.' };
    if (!(await optedIn(rep.reporter_profile_id))) return { sent: false, reason: 'The resident did not turn on texts.' };
    const number = normalizeMobile(rep.reporter_contact);
    if (!number) return { sent: false, reason: 'No mobile number on the report.' };
    return logAndSend(db, send, { kind, ref_id: id, ref_status: rep.status, reference: rep.reference_number }, number, message, userId);
  }

  // kind === 'assigned'
  const message = assignedText(place, rep.reference_number, rep.category, rep.urgency);
  if (!message) return { sent: false, reason: 'Only high and urgent reports are texted to officials.' };
  if (!rep.assigned_official_id) return { sent: false, reason: 'No official assigned.' };
  const o = await db(`officials?id=eq.${rep.assigned_official_id}&select=contact_details`);
  const number = findMobile(o.ok && Array.isArray(o.data) ? o.data[0]?.contact_details : null);
  if (!number) return { sent: false, reason: 'The official has no mobile number in the directory.' };
  // One text per official per report.
  return logAndSend(db, send, { kind, ref_id: id, ref_status: rep.assigned_official_id, reference: rep.reference_number }, number, message, userId);
};

/** Test text from the SMS page. Only management may log a 'test' row, so the database checks who asks. */
export const sendTest = async (db: Rest, send: (number: string, message: string) => Promise<unknown>, place: string, rawNumber: unknown, userId: string): Promise<Outcome> => {
  const number = normalizeMobile(typeof rawNumber === 'string' ? rawNumber : '');
  if (!number) return { sent: false, reason: 'Enter a mobile number like 0917 123 4567.' };
  return logAndSend(db, send, { kind: 'test', ref_id: crypto.randomUUID(), ref_status: 'test', reference: 'Test' }, number, testText(place), userId);
};
