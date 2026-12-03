import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, CircleAlert, CircleCheck, CircleDot, FileCheck2, FileText, Hourglass, IdCard, MessageCircle, Printer, TriangleAlert } from 'lucide-react';
import { useBarangay } from '../../context/BarangayContext';
import { usingSupabase } from '../../lib/supabase';
import { hasIdPhoto, uploadIdPhoto } from '../../lib/db/uploads';
import { Button } from '../ui';
import { useT } from '../../i18n';
import { IconCircle, List, ListRow, Page, Section, type IconTone } from './kit';

/** Pages that send something in the resident's name, so staff must have checked the account first. */
export const NEEDS_VERIFIED_ACCOUNT = new Set(['request_wizard', 'printing', 'court', 'appointments']);

/**
 * True when a signed-in resident can't send requests yet. Connected: until staff verify the account.
 * Demo mode: only when Settings → Developer signed in as an unchecked or turned-down resident.
 */
export const useAccountNotReady = () => {
  const { currentRole, currentUser } = useBarangay();
  if (currentRole !== 'citizen') return false;
  if (usingSupabase) return currentUser.accountStatus !== 'verified' || !currentUser.residentId;
  return currentUser.accountStatus === 'pending' || currentUser.accountStatus === 'rejected';
};

const ID_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'];
const MAX_ID_BYTES = 10 * 1024 * 1024;

/**
 * Staff need the ID photo to check an account. It's sent at sign-up, but when the email must be
 * confirmed first there is no session to upload with yet, so it's asked for here instead.
 */
const IdPhotoCheck: React.FC = () => {
  const { currentUser } = useBarangay();
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<'checking' | 'missing' | 'sending' | 'done' | 'unknown'>('checking');
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!usingSupabase || !currentUser.id) return;
    let cancelled = false;
    hasIdPhoto(currentUser.id).then(
      has => !cancelled && setState(has ? 'unknown' : 'missing'),
      () => !cancelled && setState('unknown'),
    );
    return () => {
      cancelled = true;
    };
  }, [currentUser.id]);

  const send = (file: File | undefined) => {
    if (!file) return;
    if (!ID_TYPES.includes(file.type)) return setError(t('Use a photo (JPG, PNG) or a PDF of your ID.'));
    if (file.size > MAX_ID_BYTES) return setError(t('That file is too big. Use one up to 10 MB.'));
    setError(undefined);
    setState('sending');
    uploadIdPhoto(currentUser.id, file).then(
      () => setState('done'),
      (e: unknown) => {
        setState('missing');
        setError(e instanceof Error ? t(e.message) : String(e));
      },
    );
  };

  if (state === 'done')
    return (
      <Section>
        <p role="status" className="flex items-center gap-2 font-semibold text-success-fg">
          <CircleCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
          {t('Thanks! Staff can now check your ID.')}
        </p>
      </Section>
    );
  if (state !== 'missing' && state !== 'sending') return null;
  return (
    <Section>
      <div className="flex items-start gap-3">
        <IconCircle tone="amber">
          <IdCard />
        </IconCircle>
        <div className="min-w-0">
          <h2 className="text-[1.0625rem] font-semibold text-ink">{t('Add your ID photo')}</h2>
          <p className="text-meta text-muted">{t('We didn’t get it when you signed up. Staff need it to check your account.')}</p>
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-3 rounded-control bg-danger-bg text-danger-fg text-meta font-semibold px-3 py-2">
          {error}
        </p>
      )}
      <input
        ref={input}
        type="file"
        accept={ID_TYPES.join(',')}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={e => {
          send(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <Button variant="brand" fullWidth className="mt-4" disabled={state === 'sending'} aria-busy={state === 'sending'} onClick={() => input.current?.click()}>
        {state === 'sending' ? t('Uploading…') : t('Choose a photo of your ID')}
      </Button>
    </Section>
  );
};

const FEATURE: Record<string, { title: string; icon: React.ReactNode; tone: IconTone }> = {
  request_wizard: { title: 'Requesting documents', icon: <FileText />, tone: 'navy' },
  printing: { title: 'Printing', icon: <Printer />, tone: 'green' },
  court: { title: 'Booking the court', icon: <CircleDot />, tone: 'amber' },
  appointments: { title: 'Visiting the hall', icon: <CalendarDays />, tone: 'blue' },
};

/**
 * Shown instead of a request form while staff haven't verified the account (or turned it down).
 * Requests carry the resident's name, so the barangay checks who they are first.
 */
export const AccountNotReady: React.FC<{ tab: string }> = ({ tab }) => {
  const { currentUser, setActiveTab } = useBarangay();
  const t = useT();
  const f = FEATURE[tab] ?? FEATURE.request_wizard;
  const rejected = currentUser.accountStatus === 'rejected';

  return (
    <Page>
      {!rejected && <IdPhotoCheck />}
      <Section className="text-center">
        <div className="grid justify-items-center gap-1 py-4">
          <span className="relative">
            <IconCircle tone={f.tone} size="lg" className="!w-16 !h-16 [&_svg]:!w-8 [&_svg]:!h-8">
              {f.icon}
            </IconCircle>
            <span aria-hidden="true" className="absolute -right-1 -bottom-1 w-7 h-7 rounded-full bg-surface border border-line grid place-items-center text-muted">
              {rejected ? <CircleAlert className="w-3.5 h-3.5" strokeWidth={2.2} /> : <Hourglass className="w-3.5 h-3.5" strokeWidth={2.2} />}
            </span>
          </span>
          <h1 className="mt-4 font-display text-[1.375rem] sm:text-[1.5rem] font-bold text-ink leading-tight">
            {rejected ? t('We couldn’t verify your account') : t('Almost there')}
          </h1>
          <p className="text-muted max-w-[36ch]">
            {rejected
              ? currentUser.rejectionReason || t('Please visit the barangay hall with a valid ID.')
              : t('{feature} opens once barangay staff have checked your account. We’ll let you know.', { feature: t(f.title) })}
          </p>
          {!rejected && (
            <p className="mt-1 text-meta text-muted max-w-[38ch]">{t('They compare your ID with the resident records, so requests in your name really come from you.')}</p>
          )}
        </div>
      </Section>

      <Section flush title={t('You can do these now')}>
        <List>
          <ListRow icon={<IconCircle tone="red"><TriangleAlert /></IconCircle>} title={t('Report a problem')} sub={t('No account needed')} onClick={() => setActiveTab('complaints')} />
          <ListRow icon={<IconCircle tone="gray"><FileCheck2 /></IconCircle>} title={t('Check a document')} sub={t('See if a barangay paper is real')} onClick={() => setActiveTab('qr_verify')} />
          <ListRow icon={<IconCircle tone="navy"><MessageCircle /></IconCircle>} title={t('Ask Kap')} sub={t('Questions about papers, fees and hours')} onClick={() => setActiveTab('ai_assistant')} />
        </List>
      </Section>
    </Page>
  );
};
