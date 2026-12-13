import React, { useCallback, useEffect, useState } from 'react';
import { MessageSquareText, Send } from 'lucide-react';
import { useBarangay } from '../../context/BarangayContext';
import { Button, Card, CardHeader, Field, Input, PageHeader, StatusPill, Switch, formatShortDateTime, type Tone } from '../ui';
import { recentSmsLog, sendTestSms, smsServerStatus, smsSwitch, type SmsLogRow, type SmsStatus } from '../../lib/sms';
import { usingSupabase } from '../../lib/supabase';

/*
 * Admin · Text messages (optional SMS through Semaphore; backend/sms.ts).
 * Texts go out only when the server has the barangay's Semaphore key AND this switch is on.
 * Residents choose for themselves in their Notifications settings. Staff with management access
 * turn it on, send a test, and see every text that was tried.
 */

const KIND: Record<string, string> = { request: 'Request', report: 'Report', assigned: 'To official', test: 'Test' };
const STATE: Record<string, { label: string; tone: Tone }> = {
  sent: { label: 'Sent', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  sending: { label: 'Sending', tone: 'neutral' },
};

export const AdminSms: React.FC = () => {
  const { addToast, logAudit, currentUser } = useBarangay();
  const [status, setStatus] = useState<SmsStatus | null>(null);
  const [on, setOn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [number, setNumber] = useState('');
  const [testing, setTesting] = useState(false);
  const [log, setLog] = useState<SmsLogRow[]>([]);

  const refresh = useCallback(async () => {
    const [s, sw, l] = await Promise.all([smsServerStatus(), smsSwitch.get(), recentSmsLog()]);
    setStatus(s);
    setOn(sw);
    setLog(l);
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const toggle = async (v: boolean) => {
    setSaving(true);
    const error = await smsSwitch.set(v);
    setSaving(false);
    if (error) return addToast('The switch wasn’t saved', error, 'error');
    setOn(v);
    logAudit(v ? 'Turned On Text Messages' : 'Turned Off Text Messages', 'Configuration', `SMS through Semaphore. By ${currentUser.name}`);
    addToast(v ? 'Text messages are on' : 'Text messages are off', v ? 'Residents who chose texts will get them.' : 'Nothing will be texted. The app still shows every update.', 'success');
  };

  const test = async () => {
    setTesting(true);
    const r = await sendTestSms(number);
    setTesting(false);
    if (r.sent) addToast('Test text sent', 'It should arrive within a minute.', 'success');
    else addToast('The test text wasn’t sent', r.reason ?? 'Try again.', 'error');
    void refresh();
  };

  const ready = !!status?.configured;
  // One plain line under the switch: whether texts can go out, and if not, why.
  const note = !usingSupabase
    ? 'Demo mode: texts are never sent.'
    : !status
      ? 'Checking…'
      : !status.reachable
        ? 'Not set up yet: the server isn’t running.'
        : !ready
          ? 'Not set up yet: the server has no Semaphore key.'
          : on
            ? 'On. Residents who chose texts get them. Each text uses one credit.'
            : 'Off. The app still shows every update, for free.';

  return (
    <div className="max-w-[760px]">
      <PageHeader title="Text messages" description="Optional texts to residents about their requests and reports." />

      <Card>
        <div className="-my-2">
          <Switch
            icon={<MessageSquareText />}
            label="Send text messages"
            description={note}
            checked={on}
            disabled={!usingSupabase || saving || (!ready && !on)}
            onChange={v => void toggle(v)}
          />
        </div>

        {ready && usingSupabase && (
          <div className="mt-4 pt-4 border-t border-line-soft grid sm:grid-cols-[minmax(0,1fr)_auto] gap-x-3 items-end">
            <Field label="Send a test to" help="Uses one credit.">
              {p => <Input {...p} inputMode="tel" placeholder="0917 123 4567" value={number} onChange={e => setNumber(e.target.value)} />}
            </Field>
            <Button variant="secondary" className="mb-3 justify-self-start" onClick={() => void test()} disabled={testing || !number.trim()} icon={<Send className="w-4 h-4" aria-hidden="true" />}>
              {testing ? 'Sending…' : 'Send test'}
            </Button>
          </div>
        )}

        <details className="mt-4 pt-3 border-t border-line-soft group">
          <summary className="cursor-pointer text-meta font-semibold text-primary py-1">How it works</summary>
          <div className="text-meta text-ink mt-2 space-y-3">
            <div>
              <p className="font-semibold">What gets texted</p>
              <ul className="list-disc pl-5 space-y-0.5 mt-1">
                <li>A request is ready to claim, needs a correction, or was not approved.</li>
                <li>A report gets a hearing date, is resolved, or is closed.</li>
                <li>An official is given a high or urgent report (to their number in Officials).</li>
              </ul>
              <p className="text-caption text-muted mt-1">Only residents who turned texts on in their settings. Reference numbers only, no names. Each step once.</p>
            </div>
            <div>
              <p className="font-semibold">Setting it up</p>
              <ol className="list-decimal pl-5 space-y-0.5 mt-1">
                <li>Make a Semaphore account at semaphore.co and buy credits.</li>
                <li>Give its API key to whoever runs the server (SEMAPHORE_API_KEY).</li>
                <li>Send a test here, then turn the switch on.</li>
              </ol>
            </div>
          </div>
        </details>
      </Card>

      {log.length > 0 && (
        <Card className="mt-4 min-w-0">
          <CardHeader title="Recent texts" />
          <ul className="divide-y divide-line-soft -my-2">
            {log.map(r => (
              <li key={r.id} className="py-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-meta">
                <span className="font-semibold text-ink whitespace-nowrap">{r.reference}</span>
                <span className="text-muted">{KIND[r.kind] ?? r.kind} · {r.to_masked} · {formatShortDateTime(r.created_at)}</span>
                <span className="ml-auto"><StatusPill tone={STATE[r.state]?.tone ?? 'neutral'}>{STATE[r.state]?.label ?? r.state}</StatusPill></span>
                {r.error && <p className="basis-full text-caption text-muted break-words">{r.error}</p>}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
};
