import React from 'react';
import {
  Bell,
  Check,
  CircleDot,
  FileText,
  ImageIcon,
  LayoutDashboard,
  Lock,
  MessageSquareText,
  Printer,
  Search,
  TriangleAlert,
} from 'lucide-react';
import { useLanguage, useT } from '../../../i18n';
import { SteadyText } from '../../../i18n/SteadyText';
import { courtCalendar, dateLocale, weekdayInitials } from './courtCalendar';

/*
 * The landing page's feature content: one entry per part of eKapitan, each with copy for the
 * scroll tour and a miniature of the real screen. Miniatures are illustrative (marked "Preview"),
 * use only the landing palette (navy on white/mist; green only for "ready"), and never go below 12px.
 * FEATURES keeps the English and is translated where it is rendered (t(f.title) etc.); the Filipino
 * is in src/i18n/fil/landing-previews.ts. 'Ask Kap' is a product name and is never translated.
 */

export interface Feature {
  id: string;
  /** Short tab label */
  tab: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  /** Scroll-tour heading and copy */
  title: string;
  text: string;
  points: string[];
  /** The text message that pops up over the preview, if any */
  notice?: string;
  Panel: React.FC;
}

/* ---------- tiny shared pieces ---------- */

export const Pill: React.FC<{ tone?: 'navy' | 'ready' | 'quiet'; children: React.ReactNode }> = ({ tone = 'navy', children }) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-label font-semibold whitespace-nowrap
      ${tone === 'ready' ? 'bg-success-bg text-success-fg' : tone === 'quiet' ? 'bg-mist text-muted' : 'bg-navy-tint text-navy-ink'}`}
  >
    <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-current" />
    {children}
  </span>
);

const ScreenHeader: React.FC<{ icon: React.ReactNode; title: string; right?: React.ReactNode }> = ({ icon, title, right }) => (
  <div className="flex items-center gap-2.5 pb-3 mb-3 border-b border-hairline">
    <span className="w-8 h-8 rounded-lg grid place-items-center bg-navy-tint text-navy-ink [&_svg]:w-4 [&_svg]:h-4">{icon}</span>
    <b className="font-display text-navy-ink">{title}</b>
    <span className="ml-auto">{right}</span>
  </div>
);

const Row: React.FC<{ title: string; meta: string; right: React.ReactNode }> = ({ title, meta, right }) => (
  <div className="flex items-center gap-3 py-2.5 border-b border-hairline last:border-b-0">
    <div className="min-w-0">
      <b className="block text-meta font-semibold text-ink truncate">{title}</b>
      <span className="text-label text-muted">{meta}</span>
    </div>
    <span className="ml-auto shrink-0">{right}</span>
  </div>
);

/* ---------- panels ---------- */

const DocumentsPanel: React.FC = () => {
  const t = useT();
  return (
    <div>
      <ScreenHeader icon={<FileText strokeWidth={1.8} />} title={t('Documents')} right={<Search className="w-4 h-4 text-muted" aria-hidden="true" />} />
      <Row title="Barangay Clearance" meta="₱50.00 · REQ-2026-0817" right={<Pill tone="ready"><SteadyText text={'Ready for pickup'} align="start" /></Pill>} />
      <Row title="Certificate of Residency" meta="₱30.00 · REQ-2026-0820" right={<Pill><SteadyText text={'Under review'} align="start" /></Pill>} />
      <Row title="Certificate of Indigency" meta={`${t('Free')} · REQ-2026-0822`} right={<Pill tone="quiet"><SteadyText text={'Pending'} align="start" /></Pill>} />
      <div className="mt-4 h-11 rounded-control bg-navy text-white grid place-items-center text-meta font-semibold">{t('Request a document')}</div>
    </div>
  );
};

const ReportsPanel: React.FC = () => {
  const t = useT();
  const stages = ['Received', 'Under review', 'Action taken', 'Resolved'];
  return (
    <div>
      <ScreenHeader icon={<TriangleAlert strokeWidth={1.8} />} title={t('Report a concern')} right={<span className="text-label text-muted">RPT-2026-0034</span>} />
      <b className="block text-meta font-semibold text-ink">{t('Streetlight out near the chapel')}</b>
      <span className="text-label text-muted">{t('Public safety')} · Rizal St.</span>
      <div className="mt-3 h-16 rounded-control bg-mist border border-hairline grid place-items-center text-muted">
        <ImageIcon className="w-5 h-5" strokeWidth={1.8} aria-hidden="true" />
      </div>
      <ol className="mt-4 grid grid-cols-4 gap-1.5" aria-label={t('Report progress')}>
        {stages.map((s, i) => (
          <li key={s} className="grid gap-1.5">
            <span className={`h-1.5 rounded-full ${i <= 1 ? 'bg-navy' : i === 2 ? 'bg-navy/30' : 'bg-hairline'}`} />
            <span className={`text-label leading-tight ${i <= 1 ? 'text-ink font-semibold' : 'text-muted'}`}>{t(s)}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4 flex items-center gap-2 text-label text-muted">
        <Lock className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" /> {t('Your name is hidden from the person you report.')}
      </p>
    </div>
  );
};

const CourtPanel: React.FC = () => {
  const t = useT();
  const lang = useLanguage();
  // Two weeks around today: past · open · booked · picked
  const cal = React.useMemo(() => courtCalendar(dateLocale(lang)), [lang]);
  return (
    <div>
      <ScreenHeader icon={<CircleDot strokeWidth={1.8} />} title={t('Court reservation')} right={<span className="text-label text-muted">{cal.month}</span>} />
      <div className="grid grid-cols-7 gap-1.5 text-center">
        {weekdayInitials(lang).map((d, i) => (
          <span key={i} className="text-label text-muted font-semibold">
            {d}
          </span>
        ))}
        {cal.days.map(({ key, date, state: s }) => (
          <span
            key={key}
            className={`h-8 rounded-lg grid place-items-center text-label font-semibold
              ${s === 3 ? 'bg-navy text-white' : s === 1 ? 'bg-navy-tint text-navy-ink' : s === 2 ? 'bg-mist text-muted line-through' : 'text-muted/60'}`}
          >
            {date}
          </span>
        ))}
      </div>
      <div className="mt-3 grid gap-2">
        <div className="flex items-center justify-between rounded-control border-2 border-navy-ink bg-navy-tint px-3 py-2">
          <span className="text-meta font-semibold text-navy-ink">{t('{from} to {to}', { from: '4:00 PM', to: '6:00 PM' })}</span>
          <Pill tone="ready"><SteadyText text={'Available'} align="start" /></Pill>
        </div>
        <div className="flex items-center justify-between rounded-control border border-hairline bg-mist px-3 py-2">
          <span className="text-meta text-muted">{t('{from} to {to}', { from: '6:00 PM', to: '8:00 PM' })}</span>
          <Pill tone="quiet"><SteadyText text={'Booked'} align="start" /></Pill>
        </div>
      </div>
    </div>
  );
};

const PrintingPanel: React.FC = () => {
  const t = useT();
  return (
    <div>
      <ScreenHeader icon={<Printer strokeWidth={1.8} />} title={t('Printing')} right={<Pill tone="ready"><SteadyText text={'Free'} align="start" /></Pill>} />
      <div className="flex items-center gap-3 rounded-control border border-hairline p-3">
        <span className="w-9 h-11 rounded-md bg-navy-tint text-navy-ink grid place-items-center text-label font-bold">PDF</span>
        <div>
          <b className="block text-meta font-semibold text-ink">Scholarship-form.pdf</b>
          <span className="text-label text-muted">{t('We counted {n} pages', { n: 4 })}</span>
        </div>
        <Check className="ml-auto w-4 h-4 text-primary" strokeWidth={2.5} aria-hidden="true" />
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {['A4', t('Black and white'), t('Two-sided'), t('{n} copies', { n: 2 })].map(o => (
          <span key={o} className="rounded-full border border-hairline px-2.5 py-1 text-label font-semibold text-navy-ink">
            {o}
          </span>
        ))}
      </div>
      <div className="mt-4 rounded-control bg-navy text-white p-4">
        <span className="text-label text-on-navy">{t('Your request')}</span>
        <b className="block font-display text-h3">{t('{n} pages to print', { n: 8 })}</b>
        <span className="text-label text-on-navy">{t('Pick it up at the hall when we text you.')}</span>
      </div>
    </div>
  );
};

const AskKapPanel: React.FC = () => {
  const t = useT();
  return (
    <div>
      <ScreenHeader icon={<MessageSquareText strokeWidth={1.8} />} title="Ask Kap" right={<span className="text-label text-muted">Ka-Barangay AI</span>} />
      <div className="grid gap-2.5">
        <p className="justify-self-end max-w-[80%] rounded-tile rounded-tr-sm bg-navy text-white text-meta px-3 py-2">Magkano ang barangay clearance?</p>
        <p className="max-w-[88%] rounded-tile rounded-tl-sm border border-hairline bg-surface text-meta text-ink px-3 py-2">
          <b className="font-semibold">₱50.00.</b> Libre para sa first-time jobseekers. {t('Bring a valid ID when you claim it.')}
        </p>
        <p className="justify-self-end max-w-[80%] rounded-tile rounded-tr-sm bg-navy text-white text-meta px-3 py-2">{t('What time is the hall open?')}</p>
        <span className="inline-flex gap-1 rounded-tile border border-hairline px-3 py-3 w-16" aria-label={t('Kap is typing')}>
          {[0, 1, 2].map(i => (
            <span key={i} className="w-1.5 h-1.5 rounded-full bg-muted animate-pulse" style={{ animationDelay: `${i * 160}ms` }} />
          ))}
        </span>
      </div>
    </div>
  );
};

const StaffPanel: React.FC = () => {
  const t = useT();
  const lang = useLanguage();
  return (
    <div>
      <ScreenHeader icon={<LayoutDashboard strokeWidth={1.8} />} title={t('Staff desk')} right={<span className="text-label text-muted">{t('Today')}</span>} />
      <div className="grid grid-cols-3 gap-2">
        {[
          ['Pending', '12'],
          ['Ready', '5'],
          ['Reports', '3'],
        ].map(([l, n]) => (
          <div key={l} className="rounded-control bg-mist px-3 py-2">
            <span className="text-label text-muted">{t(l)}</span>
            <b className="block font-display text-h3 text-navy-ink leading-tight">{n}</b>
          </div>
        ))}
      </div>
      <div className="mt-3">
        <Row title="Juan Dela Cruz" meta="Barangay Clearance · 9:12 AM" right={<span className="rounded-lg bg-navy text-white text-label font-semibold px-2.5 py-1">{t('Approve')}</span>} />
        <Row
          title="Ana Reyes"
          meta={`${t('Court')} · ${courtCalendar(dateLocale(lang)).pickedShort}, 4:00 PM`}
          right={<span className="rounded-lg border border-navy-ink text-navy-ink text-label font-semibold px-2.5 py-1">{t('Review')}</span>}
        />
        <Row title="Pedro Garcia" meta={`${t('Printing')} · ${t('{n} pages', { n: 8 })}`} right={<Pill tone="ready"><SteadyText text={'Ready'} align="start" /></Pill>} />
      </div>
    </div>
  );
};

export const FEATURES: Feature[] = [
  {
    id: 'documents',
    tab: 'Documents',
    icon: FileText,
    title: 'Request certificates without the trip',
    text: 'Choose the document you need, fill in a short form and upload a photo of your ID. Staff review it, and you get a text when it is ready to claim.',
    points: [
      'Clearance, residency, indigency, business clearance, first-time jobseeker and good moral certificates',
      'Claim it on weekdays, 1:00 PM to 4:00 PM, with your reference number and a valid ID',
    ],
    notice: 'Your clearance is ready',
    Panel: DocumentsPanel,
  },
  {
    id: 'reports',
    tab: 'Reports',
    icon: TriangleAlert,
    title: 'Report a concern and see it handled',
    text: 'Tell the barangay about noise, garbage, flooding, a broken streetlight or a dispute. Add a photo, and follow the report from received to resolved.',
    points: [
      'Every report gets a tracking number',
      'Hide your name from the person you are reporting; only authorized staff see it',
    ],
    notice: 'RPT-2026-0034 is under review',
    Panel: ReportsPanel,
  },
  {
    id: 'court',
    tab: 'Court',
    icon: CircleDot,
    title: 'Book the court in a few taps',
    text: 'See which days and time slots are open, pick one and say what it is for. The barangay approves it and you get notified.',
    points: ['A calendar of open, booked and closed days', 'Time slots marked available or booked'],
    notice: 'Court booking approved',
    Panel: CourtPanel,
  },
  {
    id: 'printing',
    tab: 'Printing',
    icon: Printer,
    title: 'Send a print job from home',
    text: 'Upload a PDF or Word file, choose paper size, color, sides and copies, and pick up the printout at the hall. Free for residents.',
    points: ['Page count filled in for you on most PDFs', 'A text when your printout is ready'],
    notice: 'Your printout is ready',
    Panel: PrintingPanel,
  },
  {
    id: 'ask-kap',
    tab: 'Ask Kap',
    icon: MessageSquareText,
    title: 'Ask Kap, any time',
    text: 'Ka-Barangay AI answers questions about requirements, fees and office hours in English, Tagalog or Taglish, day or night.',
    points: ['Answers come from the barangay’s own information', 'Points you to the right service when you are ready'],
    Panel: AskKapPanel,
  },
  {
    id: 'staff',
    tab: 'Staff desk',
    icon: LayoutDashboard,
    title: 'One desk for barangay staff',
    text: 'Staff see every request in one queue, oldest first, and move each one along: approve, return for correction or reject, then mark it ready and claimed.',
    points: [
      'Documents, complaints, printing and court requests in one place',
      'An overview of the day, exports for reports, and an audit log of every action',
    ],
    notice: '3 new requests today',
    Panel: StaffPanel,
  },
];

/** Small floating text message shown over a preview. */
export const Notice: React.FC<{ text: string; rippleDelay?: number }> = ({ text, rippleDelay }) => {
  const t = useT();
  return (
  <div className="flex items-center gap-3 bg-surface border border-hairline rounded-tile shadow-float pl-3 pr-4 py-2.5">
    <span className="relative w-8 h-8 rounded-full grid place-items-center bg-navy text-white shrink-0">
      {/* rippleDelay: when the notice itself arrives late, ring once it is actually visible */}
      <span
        className="absolute inset-0 rounded-full border-2 border-navy-ink ripple-once"
        style={rippleDelay === undefined ? undefined : { animationDelay: `${rippleDelay}ms` }}
      />
      <Bell className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
    </span>
    <span>
      <b className="block text-meta font-semibold text-ink leading-tight">{text}</b>
      <span className="text-label text-muted">{t('SMS · just now')}</span>
    </span>
  </div>
  );
};

/** Device-style frame that every preview sits in. */
export const PreviewFrame: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => {
  const t = useT();
  return (
  <div className={`bg-surface border border-hairline rounded-card shadow-float overflow-hidden ${className}`}>
    <div className="flex items-center gap-1.5 px-4 h-9 border-b border-hairline bg-mist" aria-hidden="true">
      <span className="w-2.5 h-2.5 rounded-full bg-hairline" />
      <span className="w-2.5 h-2.5 rounded-full bg-hairline" />
      <span className="w-2.5 h-2.5 rounded-full bg-hairline" />
      <span className="ml-auto text-label font-semibold text-muted"><SteadyText text="Preview" align="end" /></span>
    </div>
    <div className="p-4 sm:p-5">{children}</div>
  </div>
  );
};
