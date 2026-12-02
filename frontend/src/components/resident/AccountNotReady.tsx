import React from 'react';
import { CalendarDays, CircleAlert, CircleDot, FileCheck2, FileText, Hourglass, MessageCircle, Printer, TriangleAlert } from 'lucide-react';
import { useBarangay } from '../../context/BarangayContext';
import { usingSupabase } from '../../lib/supabase';
import { useT } from '../../i18n';
import { IconCircle, List, ListRow, Page, Section, type IconTone } from './kit';

/** Pages that send something in the resident's name, so staff must have checked the account first. */
export const NEEDS_VERIFIED_ACCOUNT = new Set(['request_wizard', 'printing', 'court', 'appointments']);

/** True when a signed-in resident can't send requests yet (connected to the database only). */
export const useAccountNotReady = () => {
  const { currentRole, currentUser } = useBarangay();
  return usingSupabase && currentRole === 'citizen' && (currentUser.accountStatus !== 'verified' || !currentUser.residentId);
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
