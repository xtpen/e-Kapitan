import { supabase } from './supabase';

/*
 * Optional SMS (backend/sms.ts, migrations/018_sms.sql). The app only tells the server which
 * request or report changed; the server decides whether anyone gets a text, writes it and sends it.
 * Nothing here throws: a text that can't go out never blocks the staff member's work, and every
 * attempt shows on the Text messages page.
 */

export type SmsKind = 'request' | 'report' | 'assigned';
export type SmsOutcome = { sent: boolean; reason?: string };
export type SmsStatus = { configured: boolean; sender: string | null; reachable: boolean };
export type SmsLogRow = { id: string; kind: string; reference: string; to_masked: string; state: string; error: string | null; created_at: string };

/** Request steps and report steps that get a text (the rest show in the app only). */
export const TEXTED_REQUEST_STEPS = ['ready_for_release', 'returned', 'rejected'];
export const TEXTED_REPORT_STEPS = ['hearing_scheduled', 'resolved', 'dismissed'];

const token = async () => (supabase ? (await supabase.auth.getSession()).data.session?.access_token ?? null : null);

const post = async (path: string, body: unknown): Promise<SmsOutcome> => {
  const t = await token();
  if (!t) return { sent: false, reason: 'Not signed in.' };
  try {
    const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => null);
    return data && typeof data.sent === 'boolean' ? data : { sent: false, reason: data?.error ?? `The server answered ${res.status}.` };
  } catch {
    return { sent: false, reason: 'The server could not be reached.' };
  }
};

/** Asks the server to text whoever should hear about this change. Demo mode: does nothing. */
export const notifySms = (kind: SmsKind, id: string): Promise<SmsOutcome> =>
  supabase ? post('/api/sms/notify', { kind, id }) : Promise.resolve({ sent: false, reason: 'Demo mode.' });

export const sendTestSms = (number: string) => post('/api/sms/test', { number });

export const smsServerStatus = async (): Promise<SmsStatus> => {
  try {
    const res = await fetch('/api/sms/status');
    if (!res.ok) return { configured: false, sender: null, reachable: false };
    const data = await res.json();
    return { configured: !!data.configured, sender: data.sender ?? null, reachable: true };
  } catch {
    return { configured: false, sender: null, reachable: false };
  }
};

/** The barangay-wide switch (barangay_settings 'sms_enabled'). */
export const smsSwitch = {
  async get(): Promise<boolean> {
    if (!supabase) return false;
    const { data } = await supabase.from('barangay_settings').select('value').eq('key', 'sms_enabled').maybeSingle();
    return data?.value === 'true';
  },
  async set(on: boolean): Promise<string | null> {
    if (!supabase) return 'Demo mode.';
    const { error } = await supabase.from('barangay_settings').upsert({ key: 'sms_enabled', value: on ? 'true' : 'false', updated_at: new Date().toISOString() });
    return error?.message ?? null;
  },
};

/** A signed-in resident's own choice to get texts. */
export const smsOptIn = {
  async get(): Promise<boolean | null> {
    if (!supabase) return null;
    const { data, error } = await supabase.from('sms_optins').select('opted_in').maybeSingle();
    return error ? null : data?.opted_in === true;
  },
  async set(on: boolean): Promise<string | null> {
    if (!supabase) return null;
    const uid = (await supabase.auth.getUser()).data.user?.id;
    if (!uid) return 'Not signed in.';
    const { error } = await supabase.from('sms_optins').upsert({ profile_id: uid, opted_in: on, updated_at: new Date().toISOString() });
    return error?.message ?? null;
  },
};

export const recentSmsLog = async (limit = 30): Promise<SmsLogRow[]> => {
  if (!supabase) return [];
  const { data } = await supabase.from('sms_log').select('id, kind, reference, to_masked, state, error, created_at').order('created_at', { ascending: false }).limit(limit);
  return (data as SmsLogRow[] | null) ?? [];
};
