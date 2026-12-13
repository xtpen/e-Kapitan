import { describe, expect, it, vi } from 'vitest';
import { REPORT_TEXTS, REQUEST_TEXTS, assignedText, findMobile, maskMobile, normalizeMobile, notify, reportText, requestText, sendSemaphore, sendTest, testText } from './sms';

const ID = '11111111-2222-3333-4444-555555555555';
const OFFICIAL = '99999999-2222-3333-4444-555555555555';

/** A pretend Supabase REST API: rows per table, and what the log insert answers. */
const fakeDb = (o: { enabled?: boolean; optedIn?: boolean; request?: any; report?: any; official?: any; logStatus?: number } = {}) => {
  const calls: { path: string; method: string; body?: any }[] = [];
  const db = async (path: string, init: { method?: string; body?: unknown } = {}) => {
    const method = init.method ?? 'GET';
    calls.push({ path, method, body: init.body });
    const ok = (data: any) => ({ ok: true, status: 200, data });
    if (path.startsWith('barangay_settings')) return ok([{ value: o.enabled === false ? 'false' : 'true' }]);
    if (path.startsWith('sms_optins')) return ok(o.optedIn === false ? [] : [{ opted_in: true }]);
    if (path.startsWith('document_requests')) return ok(o.request ? [o.request] : []);
    if (path.startsWith('incident_reports')) return ok(o.report ? [o.report] : []);
    if (path.startsWith('profiles')) return ok([{ id: 'profile-1' }]);
    if (path.startsWith('officials')) return ok(o.official ? [o.official] : []);
    if (path.startsWith('sms_log') && method === 'POST') {
      const status = o.logStatus ?? 201;
      return { ok: status < 300, status, data: status < 300 ? [{ id: 'log-1' }] : { message: 'no' } };
    }
    return ok(null);
  };
  return { db, calls };
};

const request = { reference_number: 'REQ-2026-0001', status: 'ready_for_release', contact_number: '0917 123 4567', resident_id: 'res-1' };
const report = { reference_number: 'INC-2026-0001', status: 'resolved', category: 'Drainage / Flooding', urgency: 'urgent', reporter_contact: '+63 918-222-3333', reporter_profile_id: 'profile-2', assigned_official_id: OFFICIAL };

describe('numbers', () => {
  it('reads Philippine mobile numbers however they are written', () => {
    expect(normalizeMobile('0917 123 4567')).toBe('09171234567');
    expect(normalizeMobile('+63 917-123-4567')).toBe('09171234567');
    expect(normalizeMobile('639171234567')).toBe('09171234567');
    expect(normalizeMobile('9171234567')).toBe('09171234567');
    expect(normalizeMobile('(049) 562-1234')).toBeNull();
    expect(normalizeMobile('')).toBeNull();
  });
  it('finds a mobile number in an official\'s contact details', () => {
    expect(findMobile('Hall office (049) 562-1234 / cell 0918-765-4321')).toBe('09187654321');
    expect(findMobile('kagawad@example.com')).toBeNull();
  });
  it('masks the number for the log', () => {
    expect(maskMobile('09171234567')).toBe('0917•••4567');
  });
});

describe('texts', () => {
  it('fit in one SMS (160 characters) and carry no names', () => {
    const all = [
      ...Object.keys(REQUEST_TEXTS).map(s => requestText('Sto. Angel', 'REQ-2026-0001', s)!),
      ...Object.keys(REPORT_TEXTS).map(s => reportText('Sto. Angel', 'INC-2026-0001', s)!),
      assignedText('Sto. Angel', 'INC-2026-0001', 'Public Safety / Streetlight', 'urgent')!,
      assignedText('Sto. Angel', 'INC-2026-0001', 'Health or Medical Concern', 'high')!,
      testText('Sto. Angel'),
    ];
    for (const t of all) expect(t.length).toBeLessThanOrEqual(160);
  });
  it('skip steps that the app already covers', () => {
    expect(requestText('Sto. Angel', 'REQ-1', 'under_review')).toBeNull();
    expect(reportText('Sto. Angel', 'INC-1', 'in_progress')).toBeNull();
    expect(assignedText('Sto. Angel', 'INC-1', 'Noise Disturbance', 'normal')).toBeNull();
  });
});

describe('notify', () => {
  it('texts a resident who turned texts on, logging it first', async () => {
    const { db, calls } = fakeDb({ request });
    const send = vi.fn().mockResolvedValue({});
    expect(await notify(db, send, 'Sto. Angel', 'request', ID, 'staff-1')).toEqual({ sent: true });
    expect(send).toHaveBeenCalledWith('09171234567', expect.stringContaining('REQ-2026-0001 is ready to claim'));
    const log = calls.find(c => c.path.startsWith('sms_log') && c.method === 'POST')!;
    expect(log.body).toMatchObject({ kind: 'request', ref_id: ID, ref_status: 'ready_for_release', to_masked: '0917•••4567', sent_by: 'staff-1' });
    expect(calls.some(c => c.method === 'PATCH' && c.body.state === 'sent')).toBe(true);
  });
  it('sends nothing while the switch is off', async () => {
    const send = vi.fn();
    expect((await notify(fakeDb({ enabled: false, request }).db, send, 'X', 'request', ID, 's')).sent).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });
  it('sends nothing to a resident who did not turn texts on', async () => {
    const send = vi.fn();
    const r = await notify(fakeDb({ optedIn: false, report }).db, send, 'X', 'report', ID, 's');
    expect(r).toEqual({ sent: false, reason: 'The resident did not turn on texts.' });
    expect(send).not.toHaveBeenCalled();
  });
  it('texts a status once: a second try finds it in the log', async () => {
    const send = vi.fn();
    const r = await notify(fakeDb({ request, logStatus: 409 }).db, send, 'X', 'request', ID, 's');
    expect(r.reason).toBe('Already texted for this step.');
    expect(send).not.toHaveBeenCalled();
  });
  it('does not send when the database refuses the log (not staff)', async () => {
    const send = vi.fn();
    expect((await notify(fakeDb({ request, logStatus: 403 }).db, send, 'X', 'request', ID, 's')).reason).toBe('Not allowed.');
    expect(send).not.toHaveBeenCalled();
  });
  it('marks the log failed when Semaphore refuses', async () => {
    const { db, calls } = fakeDb({ report });
    const send = vi.fn().mockRejectedValue(new Error('Semaphore 401: bad key'));
    expect((await notify(db, send, 'X', 'report', ID, 's')).sent).toBe(false);
    expect(calls.find(c => c.method === 'PATCH')!.body).toMatchObject({ state: 'failed', error: 'Semaphore 401: bad key' });
  });
  it('texts the assigned official only for high or urgent reports', async () => {
    const send = vi.fn().mockResolvedValue({});
    const official = { contact_details: 'Cell 0918 765 4321' };
    expect((await notify(fakeDb({ report, official }).db, send, 'Sto. Angel', 'assigned', ID, 's')).sent).toBe(true);
    expect(send).toHaveBeenCalledWith('09187654321', expect.stringContaining('URGENT report INC-2026-0001'));
    const normal = await notify(fakeDb({ report: { ...report, urgency: 'normal' }, official }).db, vi.fn(), 'X', 'assigned', ID, 's');
    expect(normal.sent).toBe(false);
  });
  it('rejects ids that are not record ids', async () => {
    expect((await notify(fakeDb({ request }).db, vi.fn(), 'X', 'request', "1' or 1=1", 's')).reason).toBe('Unknown record.');
  });
});

describe('test text', () => {
  it('needs a real mobile number', async () => {
    expect((await sendTest(fakeDb().db, vi.fn(), 'X', '12345', 's')).sent).toBe(false);
  });
  it('sends to the number given', async () => {
    const send = vi.fn().mockResolvedValue({});
    expect((await sendTest(fakeDb().db, send, 'Sto. Angel', '0917-123-4567', 's')).sent).toBe(true);
    expect(send).toHaveBeenCalledWith('09171234567', testText('Sto. Angel'));
  });
});

describe('Semaphore call', () => {
  it('posts the key, number, message and sender name', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(JSON.stringify([{ message_id: 1, status: 'Queued' }]), { status: 200 }));
    await sendSemaphore('KEY', 'BrgyStAngel', '09171234567', 'Hi', fetchImpl as any);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.semaphore.co/api/v4/messages');
    const body = init.body as URLSearchParams;
    expect(Object.fromEntries(body)).toEqual({ apikey: 'KEY', number: '09171234567', message: 'Hi', sendername: 'BrgyStAngel' });
  });
  it('treats an error answer or a Failed status as a failure', async () => {
    const bad = vi.fn().mockResolvedValue(new Response('{"apikey":["invalid"]}', { status: 401 }));
    await expect(sendSemaphore('K', '', '0917', 'x', bad as any)).rejects.toThrow('Semaphore 401');
    const failed = vi.fn().mockResolvedValue(new Response(JSON.stringify([{ status: 'Failed' }]), { status: 200 }));
    await expect(sendSemaphore('K', '', '0917', 'x', failed as any)).rejects.toThrow('Failed');
  });
});
