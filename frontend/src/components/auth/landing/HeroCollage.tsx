import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, type Transition } from 'motion/react';
import { useLessMotion } from '../../../context/PreferencesContext';
import { Bell, Check, CircleDot, FileText, ImageIcon, Lock, MessageSquareText, Search, TriangleAlert } from 'lucide-react';
import { Pill } from './features';
import { useLanguage, useT } from '../../../i18n';
import { SteadyText } from '../../../i18n/SteadyText';
import { courtCalendar, dateLocale, daysAgo, weekdayInitials } from './courtCalendar';

/*
 * Hero collage: several parts of eKapitan at once, layered like screens on a desk.
 *   Lead        Documents, in front
 *   Support     Court reservation (behind, top right) and a Report (behind, bottom right), tilted
 *   Decoration  an Ask Kap reply and a text-message notice, floating on top
 *
 * Each card has three modes:
 *   rest  the small card, as laid out
 *   peek  while nobody is using the section, one random card now and then plays a tiny loop in
 *         place (a pill turns ready, the bell rings…), so the section feels alive. No movement.
 *   open  hover (mouse) or tap (touch, keyboard): the card comes to the front, straightens, grows to
 *         show more of the real screen and plays it through. The other cards step back. Leave, tap
 *         again, tap outside, press Escape or scroll away and it shrinks back; a tapped card also
 *         shrinks back by itself after a while.
 *
 * Phones have room for one card in the top spot, so Court, Ask Kap and Report take turns there.
 *
 * Entrance is one wave on first load. While you scroll past, layers drift at different speeds
 * (parallax, transforms written directly, no React render per frame). Under reduced motion there
 * are no idle loops and an opened card jumps straight to its last frame.
 */

type CardId = 'court' | 'report' | 'documents' | 'kap' | 'sms';
type Mode = 'rest' | 'peek' | 'open';

/** One timing family for everything here: quick, soft landing. */
const EASE = [0.23, 1, 0.32, 1] as const;
const SWAP: Transition = { duration: 0.3, ease: EASE };
const GROW: Transition = { duration: 0.4, ease: EASE };
const LIFT: Transition = { type: 'spring', duration: 0.45, bounce: 0.15 };

/** Entrance timing for one layer: delay and travel distance. */
const enter = (delay: number, rise: number): React.CSSProperties =>
  ({
    animation: `rise 680ms cubic-bezier(0.23, 1, 0.32, 1) ${delay}ms both`,
    '--rise': `${rise}px`,
  }) as React.CSSProperties;

/**
 * Steps of a little script: 0 while off, then 1, 2, … at the given times (ms) after it starts.
 * Turning off resets to 0 at once; reduced motion goes straight to the last step.
 */
const useSteps = (on: boolean, times: readonly number[]) => {
  const reduce = useLessMotion();
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!on) return setStep(0);
    if (reduce) return setStep(times.length);
    const ids = times.map((t, i) => window.setTimeout(() => setStep(i + 1), t));
    return () => ids.forEach(window.clearTimeout);
  }, [on, reduce, times]);
  return step;
};

/** The open script and the idle loop of one card. */
const useScript = (mode: Mode, open: readonly number[], peek: readonly number[]) => ({
  s: useSteps(mode === 'open', open),
  p: useSteps(mode === 'peek', peek),
});

/* ---------- shared pieces ---------- */

const Card: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="bg-surface border border-hairline rounded-card shadow-float p-4 sm:p-5">{children}</div>
);

const Tile: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="w-8 h-8 shrink-0 rounded-lg grid place-items-center bg-navy-tint text-navy-ink [&_svg]:w-4 [&_svg]:h-4">{children}</span>
);

const Header: React.FC<{ icon: React.ReactNode; title: string; right?: React.ReactNode }> = ({ icon, title, right }) => (
  <div className="flex items-center gap-2.5 pb-3 mb-3 border-b border-hairline">
    <Tile>{icon}</Tile>
    <b className="font-display text-navy-ink truncate">{title}</b>
    {right && <span className="ml-auto shrink-0 text-label font-semibold text-muted">{right}</span>}
  </div>
);

type Tone = 'navy' | 'ready' | 'quiet';

/**
 * A status pill that crossfades when its status changes. Takes the English label and translates it
 * here, keyed on the English, so switching language doesn't replay this swap on top of the page's own
 * language animation.
 */
const SwapPill: React.FC<{ tone?: Tone; children: string }> = ({ tone, children }) => {
  const t = useT();
  return (
  <AnimatePresence mode="popLayout" initial={false}>
    <motion.span
      key={children}
      className="inline-block"
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.85 }}
      transition={SWAP}
    >
      <Pill tone={tone}><SteadyText text={children} align="start" /></Pill>
    </motion.span>
  </AnimatePresence>
  );
};

/** Grows open from nothing (and shrinks back), so the card's height follows smoothly. */
const Grow: React.FC<{ show: boolean; children: React.ReactNode; className?: string }> = ({ show, children, className }) => (
  <AnimatePresence initial={false}>
    {show && (
      <motion.div
        initial={{ opacity: 0, height: 0 }}
        animate={{ opacity: 1, height: 'auto' }}
        exit={{ opacity: 0, height: 0 }}
        transition={GROW}
        className="overflow-hidden"
      >
        <div className={className}>{children}</div>
      </motion.div>
    )}
  </AnimatePresence>
);

/** A step in a progress list: done (check), current (ring) or still to come. */
const StepDot: React.FC<{ state: 'done' | 'now' | 'todo'; ready?: boolean }> = ({ state, ready }) => (
  <span
    className={`relative w-5 h-5 shrink-0 rounded-full grid place-items-center transition-colors duration-300
      ${state === 'done' ? (ready ? 'bg-success-fg text-white' : 'bg-navy text-white') : state === 'now' ? 'border-2 border-navy bg-surface' : 'border-2 border-hairline bg-surface'}`}
  >
    <AnimatePresence initial={false}>
      {state === 'done' && (
        <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: 'spring', duration: 0.35, bounce: 0.3 }} className="grid">
          <Check className="w-3 h-3" strokeWidth={3} />
        </motion.span>
      )}
    </AnimatePresence>
  </span>
);

/* ---------- Court reservation: pick a day and a time, then it gets approved ---------- */

const COURT_OPEN = [250, 750, 1500, 2300, 3400] as const;
const COURT_PEEK = [200, 800] as const;
const COURT_SLOTS = [
  { from: '4:00 PM', to: '6:00 PM', open: true },
  { from: '6:00 PM', to: '8:00 PM', open: false },
  { from: '8:00 PM', to: '10:00 PM', open: true },
];

const CourtCard: React.FC<{ mode: Mode }> = ({ mode }) => {
  const t = useT();
  const lang = useLanguage();
  const short = useIsPhone();
  const { s, p } = useScript(mode, COURT_OPEN, COURT_PEEK);
  const pointing = s === 1 || p === 1;
  const picked = s >= 2 || p >= 2;
  // Two weeks around today, so the preview always shows the current month.
  const cal = useMemo(() => courtCalendar(dateLocale(lang)), [lang]);
  return (
    <Card>
      <Header icon={<CircleDot strokeWidth={1.8} />} title={t('Court')} right={cal.month} />
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center">
        {weekdayInitials(lang).map((d, i) => (
          <span key={i} className="text-label font-semibold text-muted">
            {d}
          </span>
        ))}
        {cal.days.map(({ key, date: d, state: dayState }) => {
          const target = dayState === 3;
          const chosen = target && picked;
          // The day to be picked looks open until the script picks it.
          const state = target ? 1 : dayState;
          return (
            <motion.span
              key={key}
              animate={{ scale: chosen ? [1, 1.16, 1] : 1 }}
              transition={{ duration: 0.35, ease: EASE }}
              className={`h-7 rounded-md grid place-items-center text-label font-semibold transition-[background-color,color,box-shadow] duration-300
                ${chosen ? 'bg-navy text-white' : state === 1 ? 'bg-navy-tint text-navy-ink' : state === 2 ? 'bg-mist text-muted line-through' : 'text-muted/60'}
                ${target && pointing ? 'ring-2 ring-navy-ink ring-offset-1 ring-offset-surface' : ''}`}
            >
              {d}
            </motion.span>
          );
        })}
      </div>

      {/* Rest: the legend. Open: the times for the picked day, then the booking. */}
      <Grow show={s < 2} className="pt-3 flex items-center gap-3 text-label text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-navy-tint" /> <SteadyText text="Open" align="start" />
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-mist border border-hairline" /> {t('Booked')}
        </span>
      </Grow>
      <Grow show={s >= 2} className="pt-3">
        <span className="block text-label font-semibold text-muted mb-1.5">{cal.pickedLong}</span>
        <div className="grid gap-1.5">
          {COURT_SLOTS.map((slot, i) => {
            const mine = i === 0 && s >= 3;
            return (
              <div
                key={slot.from}
                className={`flex items-center justify-between gap-2 rounded-control px-2.5 py-1.5 transition-colors duration-300
                  ${mine ? 'border-2 border-navy-ink bg-navy-tint' : 'border-2 border-transparent bg-mist'}`}
              >
                <span className={`text-label font-semibold ${slot.open ? 'text-navy-ink' : 'text-muted line-through'}`}>{t('{from} to {to}', { from: slot.from, to: slot.to })}</span>
                {mine ? (
                  <Check className="w-3.5 h-3.5 text-navy-ink" strokeWidth={2.6} />
                ) : (
                  <span className="text-label text-muted">{t(slot.open ? 'Open' : 'Booked')}</span>
                )}
              </div>
            );
          })}
        </div>
      </Grow>
      <Grow show={s >= 4} className="pt-3">
        <div className="rounded-control border border-hairline p-2.5">
          <b className="block text-meta font-semibold text-ink">{t('Basketball practice')}</b>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <span className="text-label text-muted">CRT-2026-0145</span>
            <SwapPill tone={s >= 5 ? 'ready' : 'navy'}>{s >= 5 ? 'Approved' : 'Pending approval'}</SwapPill>
          </div>
        </div>
        <p className="pt-2 text-label text-muted">{t(short ? 'Staff approve it. You get a text.' : 'Staff approve each booking, and you get a text.')}</p>
      </Grow>
    </Card>
  );
};

/* ---------- Report: follow a concern from received to resolved ---------- */

const REPORT_OPEN = [250, 1300, 2300] as const;
const REPORT_PEEK = [250] as const;
// The first note is a date, filled in (in the current language) when it renders.
const REPORT_STAGES = [
  { label: 'Received', note: '' },
  { label: 'Under review', note: 'Staff are checking it' },
  { label: 'Action taken', note: 'A crew is fixing the light' },
  { label: 'Resolved', note: 'The streetlight works again' },
];

const ReportCard: React.FC<{ mode: Mode }> = ({ mode }) => {
  const t = useT();
  const lang = useLanguage();
  const short = useIsPhone();
  const { s, p } = useScript(mode, REPORT_OPEN, REPORT_PEEK);
  // How many stages are reached (2 = under review, as it rests)
  const reached = Math.max(2 + Math.max(0, s - 1), 2 + p);
  const done = reached === 4;
  const status = REPORT_STAGES[reached - 1].label;
  return (
    <Card>
      <Header icon={<TriangleAlert strokeWidth={1.8} />} title={t('Report')} right="INC-2026-0412" />
      <b className="block text-meta font-semibold text-ink">{t(short ? 'Streetlight out' : 'Streetlight out near the chapel')}</b>
      <span className="text-label text-muted">{t('Public safety')} · Rizal St.</span>

      {/* Rest: progress bar. Open: every step, with what happened. */}
      <Grow show={s === 0} className="pt-3">
        <div className="grid grid-cols-4 gap-1.5">
          {[0, 1, 2, 3].map(i => (
            <span key={i} className="h-1.5 rounded-full bg-hairline overflow-hidden">
              <motion.span
                className="block h-full rounded-full origin-left bg-navy"
                initial={false}
                animate={{ scaleX: i < reached ? 1 : 0 }}
                transition={{ duration: 0.45, ease: EASE }}
              />
            </span>
          ))}
        </div>
      </Grow>
      <Grow show={s >= 1} className="pt-3 flex items-start gap-3">
        <ol className="grid flex-1 min-w-0">
          {REPORT_STAGES.map((st, i) => {
            const state = i < reached ? 'done' : i === reached ? 'now' : 'todo';
            return (
              <li key={st.label} className="flex gap-2.5">
                <span className="flex flex-col items-center">
                  <StepDot state={state} ready={done} />
                  {i < 3 && (
                    <span className="w-0.5 h-4 bg-hairline relative overflow-hidden">
                      <motion.span
                        className={`absolute inset-0 origin-top ${done ? 'bg-success-fg' : 'bg-navy'}`}
                        initial={false}
                        animate={{ scaleY: i < reached - 1 ? 1 : 0 }}
                        transition={{ duration: 0.4, ease: EASE }}
                      />
                    </span>
                  )}
                </span>
                <span className="-mt-0.5 min-w-0">
                  <b className={`block text-label font-semibold ${state === 'todo' ? 'text-muted' : 'text-ink'}`}>{t(st.label)}</b>
                  {state !== 'todo' && <span className="block text-label text-muted truncate">{st.note ? t(st.note) : `${daysAgo(2, dateLocale(lang))}, 8:14 AM`}</span>}
                </span>
              </li>
            );
          })}
        </ol>
        {/* The photo the resident attached */}
        <span className="w-20 shrink-0 grid gap-1 text-center">
          <span className="h-20 rounded-control bg-mist border border-hairline grid place-items-center text-muted">
            <ImageIcon className="w-5 h-5" strokeWidth={1.8} />
          </span>
          <span className="text-label text-muted">{t('1 photo')}</span>
        </span>
      </Grow>
      <Grow show={s >= 1}>
        <p className="pt-3 flex items-center gap-1.5 text-label text-muted">
          <Lock className="w-3 h-3 shrink-0" strokeWidth={2.2} /> {t('Your name is hidden from the person you report.')}
        </p>
      </Grow>
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-label font-semibold text-muted">{t('Status')}</span>
        <SwapPill tone={done ? 'ready' : 'navy'}>{status}</SwapPill>
      </div>
    </Card>
  );
};

/* ---------- Documents: send a request, see one get ready, follow it ---------- */

const DOC_OPEN = [250, 450, 1500, 2300] as const;
const DOC_PEEK = [300] as const;
// Document names stay in English, as on the real forms; fee 'Free' is translated.
const DOCS = {
  jobseeker: { title: 'First Time Jobseeker', fee: 'Free', ref: 'REQ-2026-0823' },
  clearance: { title: 'Barangay Clearance', fee: '₱50.00', ref: 'REQ-2026-0817' },
  residency: { title: 'Certificate of Residency', fee: '₱30.00', ref: 'REQ-2026-0820' },
  indigency: { title: 'Certificate of Indigency', fee: 'Free', ref: 'REQ-2026-0822' },
} as const;
type DocKey = keyof typeof DOCS;

const DocumentsCard: React.FC<{ mode: Mode }> = ({ mode }) => {
  const t = useT();
  const short = useIsPhone();
  const { s, p } = useScript(mode, DOC_OPEN, DOC_PEEK);
  const rows: DocKey[] = s >= 2 ? ['jobseeker', 'clearance', 'residency', 'indigency'] : ['clearance', 'residency', 'indigency'];
  const residencyReady = s >= 3 || p >= 1;
  const status = (k: DocKey) =>
    k === 'clearance' || (k === 'residency' && residencyReady) ? (
      <SwapPill tone="ready">{short ? 'Ready' : 'Ready for pickup'}</SwapPill>
    ) : k === 'residency' ? (
      <SwapPill>Under review</SwapPill>
    ) : k === 'jobseeker' ? (
      <SwapPill tone="quiet">Sent</SwapPill>
    ) : (
      <SwapPill tone="quiet">Pending</SwapPill>
    );

  return (
    <div className="bg-surface border border-hairline rounded-card shadow-float overflow-hidden">
      <div className="flex items-center gap-1.5 px-4 h-9 border-b border-hairline bg-mist">
        <span className="w-2.5 h-2.5 rounded-full bg-hairline" />
        <span className="w-2.5 h-2.5 rounded-full bg-hairline" />
        <span className="w-2.5 h-2.5 rounded-full bg-hairline" />
        <span className="ml-auto text-label font-semibold text-muted"><SteadyText text="Preview" align="end" /></span>
      </div>
      <div className="p-4 sm:p-5">
        <div className="flex items-center gap-2.5 pb-3 mb-1 border-b border-hairline">
          <Tile>
            <FileText strokeWidth={1.8} />
          </Tile>
          <b className="font-display text-navy-ink">{t('Documents')}</b>
          <Search className="ml-auto w-4 h-4 text-muted" />
        </div>
        <div className="divide-y divide-hairline">
          <AnimatePresence initial={false}>
            {rows.map(k => (
              <motion.div
                key={k}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={GROW}
                className="overflow-hidden"
              >
                <div className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0">
                    <b className="block text-meta font-semibold text-ink truncate">{DOCS[k].title}</b>
                    <span className="text-label text-muted">
                      {DOCS[k].fee === 'Free' ? t('Free') : DOCS[k].fee} · {DOCS[k].ref}
                    </span>
                  </div>
                  <span className="ml-auto shrink-0">{status(k)}</span>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        <Grow show={s >= 4} className="pt-2">
          <div className="rounded-control bg-mist p-3">
            <span className="text-label font-semibold text-muted">{t('Tracking {ref}', { ref: 'REQ-2026-0823' })}</span>
            <div className="mt-2 flex items-center gap-2">
              {['Sent', 'Checked', 'Ready'].map((l, i) => (
                <React.Fragment key={l}>
                  {i > 0 && <span className={`h-0.5 flex-1 rounded-full ${i === 1 ? 'bg-navy' : 'bg-hairline'}`} />}
                  <span className="inline-flex items-center gap-1.5 text-label font-semibold text-ink">
                    <StepDot state={i === 0 ? 'done' : i === 1 ? 'now' : 'todo'} />
                    {t(l)}
                  </span>
                </React.Fragment>
              ))}
            </div>
            <p className="mt-2 text-label text-muted">{t('We’ll text you when it’s ready.')}</p>
          </div>
        </Grow>
        <motion.div
          animate={{ scale: s === 1 ? 0.96 : 1 }}
          transition={{ duration: 0.16, ease: EASE }}
          className="mt-4 h-11 rounded-control bg-navy text-white grid place-items-center text-meta font-semibold"
        >
          {t('Request a document')}
        </motion.div>
      </div>
    </div>
  );
};

/* ---------- Ask Kap: a question, Kap typing, the answer, more to ask ---------- */

const KAP_OPEN = [150, 650, 1600, 2300] as const;
const KAP_PEEK = [100, 1500] as const;

const Typing: React.FC = () => (
  <span className="inline-flex gap-1 rounded-tile rounded-tl-sm bg-mist px-3 py-2.5">
    {[0, 1, 2].map(i => (
      <motion.span
        key={i}
        className="w-1.5 h-1.5 rounded-full bg-muted"
        animate={{ y: [0, -3, 0] }}
        transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.12, ease: 'easeInOut' }}
      />
    ))}
  </span>
);

const KapCard: React.FC<{ mode: Mode }> = ({ mode }) => {
  const t = useT();
  const short = useIsPhone();
  const { s, p } = useScript(mode, KAP_OPEN, KAP_PEEK);
  const open = mode === 'open';
  return (
    <div className={`bg-surface border border-hairline rounded-tile shadow-float transition-[padding] duration-300 ${open ? 'p-4' : 'p-3'}`}>
      <span className="flex items-center gap-2 text-label font-semibold text-muted">
        <span className="w-6 h-6 rounded-full bg-navy text-white grid place-items-center">
          <MessageSquareText className="w-3.5 h-3.5" strokeWidth={2} />
        </span>
        Ask Kap
        <span className="ml-auto font-normal">Ka-Barangay AI</span>
      </span>
      <Grow show={open && s >= 1} className="pt-2 flex justify-end">
        <p className="max-w-[90%] rounded-tile rounded-tr-sm bg-navy text-white text-meta px-3 py-2 leading-snug">{t(short ? 'Clearance price?' : 'How much is a barangay clearance?')}</p>
      </Grow>
      <Grow show={open && s === 2} className="pt-2">
        <Typing />
      </Grow>
      <Grow show={!open || s >= 3} className="pt-2">
        <p className="rounded-tile rounded-tl-sm bg-mist text-meta text-ink px-3 py-2 leading-snug">
          <b className="font-semibold">₱50.00.</b> {t('Bring a valid ID when you claim it.')}
        </p>
      </Grow>
      <Grow show={!open && p === 1} className="pt-2">
        <Typing />
      </Grow>
      <Grow show={open && s >= 4} className="pt-2 flex flex-wrap gap-1.5">
        {(short ? ['Office hours?', 'What to bring?'] : ['Office hours?', 'What to bring?', 'Track my request']).map(q => (
          <span key={q} className="rounded-full border border-hairline px-2.5 py-1 text-label font-semibold text-navy-ink">
            {t(q)}
          </span>
        ))}
        <span className="basis-full pt-1 text-label text-muted">{t(short ? 'In English or Filipino.' : 'Answers from the barangay’s own info, in English or Filipino.')}</span>
      </Grow>
    </div>
  );
};

/* ---------- Text message: it rings, then opens ---------- */

const SMS_OPEN = [100, 550, 1300] as const;
const SMS_PEEK = [100] as const;

const SmsCard: React.FC<{ mode: Mode }> = ({ mode }) => {
  const t = useT();
  const lang = useLanguage();
  const short = useIsPhone();
  const { s, p } = useScript(mode, SMS_OPEN, SMS_PEEK);
  const ringing = s === 1 || p === 1;
  return (
    <div className={`bg-surface border border-hairline rounded-tile shadow-float transition-[padding] duration-300 ${s >= 1 ? 'p-4' : 'pl-3 pr-4 py-2.5'}`}>
      <div className="flex items-center gap-3">
        <span className="relative w-8 h-8 rounded-full grid place-items-center bg-navy text-white shrink-0">
          {/* Rings once on arrival, and again each time it's opened or peeks */}
          <span
            key={ringing ? `ring-${mode}` : 'first'}
            className="absolute inset-0 rounded-full border-2 border-navy-ink ripple-once"
            style={ringing ? undefined : { animationDelay: '1100ms' }}
          />
          <motion.span
            className="grid"
            animate={{ rotate: ringing ? [0, -16, 14, -10, 6, 0] : 0 }}
            transition={{ duration: 0.5, ease: 'easeInOut' }}
          >
            <Bell className="w-4 h-4" strokeWidth={1.8} />
          </motion.span>
        </span>
        <span>
          <b className="block text-meta font-semibold text-ink leading-tight">{t('Your clearance is ready')}</b>
          <span className="text-label text-muted">{t('SMS · just now')}</span>
        </span>
      </div>
      {/* Open: the full text, then the earlier texts for the same request */}
      <Grow show={s >= 2} className="pt-3">
        <p className="rounded-tile rounded-tl-sm bg-mist px-3 py-2 text-meta text-ink leading-snug">
          {t(
            short
              ? 'Pick it up at the hall, Mon–Fri, 8–5. Bring an ID.'
              : 'Your Barangay Clearance (REQ-2026-0817) is ready. Pick it up at the barangay hall, Mon–Fri, 8 AM–5 PM. Bring a valid ID.',
          )}
        </p>
      </Grow>
      <Grow show={s >= 3} className="pt-3">
        <span className="text-label font-semibold text-muted">{t('Earlier texts')}</span>
        <ul className="mt-1.5 grid gap-1">
          {[
            [short ? '9:02 AM' : `${daysAgo(1, dateLocale(lang))}, 9:02 AM`, t(short ? 'Request received.' : 'We got your request.')],
            [short ? '1:15 PM' : `${daysAgo(1, dateLocale(lang))}, 1:15 PM`, t(short ? 'Being checked.' : 'Staff are checking it.')],
          ].map(([when, what]) => (
            <li key={when} className="flex items-baseline gap-2 text-label">
              <span className={`${short ? 'w-14' : 'w-[6.75rem]'} shrink-0 text-muted`}>{when}</span>
              <span className="text-ink">{what}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2.5 pt-2.5 border-t border-hairline text-label text-muted">{t(short ? 'A text at every step.' : 'A text at every step. No app needed.')}</p>
      </Grow>
    </div>
  );
};

/* ---------- interaction ---------- */

interface Focus {
  modeOf: (id: CardId) => Mode;
  someoneOpen: boolean;
  /** Phones: a card waiting for its turn (faded out, can't be tapped) */
  offOf: (id: CardId) => boolean;
  hoverIn: (id: CardId) => void;
  hoverOut: (id: CardId) => void;
  toggle: (id: CardId) => void;
}
const FocusCtx = createContext<Focus | null>(null);

interface LayerProps {
  id: CardId;
  /** What the card shows, for screen readers and the keyboard */
  label: string;
  /** Parallax depth */
  depth: number;
  /** Position of the layer */
  className: string;
  /** Width at rest, and when open (wider, so the full screen has room) */
  size: string;
  openSize: string;
  /** Resting stack order */
  z?: string;
  /** Resting tilt, in degrees */
  tilt?: number;
  /** Entrance delay and rise */
  entrance: [number, number];
  /** Gentle idle float (decoration only) */
  float?: 'float-slow' | 'float-slower';
  children: (mode: Mode) => React.ReactNode;
}

const Layer: React.FC<LayerProps> = ({ id, label, depth, className, size, openSize, z = '', tilt = 0, entrance, float, children }) => {
  const { modeOf, someoneOpen, offOf, hoverIn, hoverOut, toggle } = useContext(FocusCtx)!;
  const mode = modeOf(id);
  const off = offOf(id);
  const on = mode === 'open';
  const dimmed = someoneOpen && !on;
  return (
    // The outer layer carries the parallax and the stack order; the open card jumps above everything.
    <div
      data-depth={depth}
      data-card={id}
      data-off={off || undefined}
      aria-hidden={off || undefined}
      className={`absolute ${className} ${on ? `z-40 ${openSize}` : `${z} ${size}`} transition-[width,opacity] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]
        ${off ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
    >
      <div style={enter(...entrance)}>
        {/* The card itself is the trigger: its own box, nothing around it. */}
        <motion.div
          role="button"
          tabIndex={off ? -1 : 0}
          aria-pressed={on}
          aria-label={label}
          onPointerEnter={e => e.pointerType === 'mouse' && hoverIn(id)}
          onPointerLeave={e => e.pointerType === 'mouse' && hoverOut(id)}
          onClick={() => toggle(id)}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggle(id);
            }
          }}
          initial={false}
          animate={{ rotate: on ? 0 : tilt, scale: on ? 1.03 : dimmed ? 0.98 : 1, opacity: dimmed ? 0.5 : 1 }}
          whileHover={someoneOpen ? undefined : { y: -3 }}
          transition={LIFT}
          className={`group/card cursor-pointer rounded-card outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-4 focus-visible:ring-offset-canvas
            ${on ? '[&>div>*]:shadow-[0_24px_60px_-12px_rgb(0_0_0/0.35)]' : ''}`}
        >
          <div aria-hidden="true" className={float}>
            {children(mode)}
          </div>
        </motion.div>
      </div>
    </div>
  );
};

/** Phones: the cards that share the top spot, and how long each stays. */
const PHONE_TURNS: CardId[] = ['court', 'kap', 'report'];
const PHONE_TURN = 6000;
/** A tapped-open card closes by itself after this long (its demo ends by ~3.5s). */
const AUTO_CLOSE = 12000;

/** Phone width (below Tailwind's sm). */
const useIsPhone = () => {
  const query = '(max-width: 639.98px)';
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setPhone(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return phone;
};

/** Idle loop timings: first one after the entrance, then a random pause between loops. */
const IDLE_FIRST = 3200;
const IDLE_GAP: [number, number] = [2200, 4200];
const PEEK_LEN: Record<CardId, number> = { court: 2000, report: 2000, documents: 2000, kap: 2400, sms: 1400 };
/** Hint timings: first shown after the entrance (and after a card closes), then on and off. */
const HINT_FIRST = 1800;
const HINT_SHOW = 6000;
const HINT_AWAY = 9000;
/** Hover intent: ignore a mouse just passing over. */
const HOVER_IN = 110;
/** Scrolling this far (px) from where a card was opened closes it. */
const SCROLL_CLOSE = 40;
const HOVER_OUT = 140;

export const HeroCollage: React.FC = () => {
  const t = useT();
  const root = useRef<HTMLDivElement>(null);
  const reduce = useLessMotion();
  const [hover, setHover] = useState<CardId | null>(null);
  const [pinned, setPinned] = useState<CardId | null>(null);
  const [idle, setIdle] = useState<CardId | null>(null);
  const [hint, setHint] = useState(false);
  /** A card just closed by a click stays closed until the mouse leaves it. */
  const resting = useRef<CardId | null>(null);
  const hoverTimer = useRef(0);
  const scrollingUntil = useRef(0);
  const active = hover ?? pinned;
  const isPhone = useIsPhone();
  const [turn, setTurn] = useState(0);

  // Phones have room for one card in the top spot, so Court, Ask Kap and Report take turns
  // there (a slow crossfade), paused while a card is open.
  useEffect(() => {
    if (!isPhone || active || reduce) return;
    const t = window.setInterval(() => setTurn(i => (i + 1) % PHONE_TURNS.length), PHONE_TURN);
    return () => window.clearInterval(t);
  }, [isPhone, active, reduce]);

  // A card opened by a tap (phones, keyboard) shrinks back by itself after a while, once its
  // little demo has long finished. Mouse users close it by moving away, so no timer for them.
  useEffect(() => {
    if (!pinned || hover) return;
    const t = window.setTimeout(() => setPinned(null), AUTO_CLOSE);
    return () => window.clearTimeout(t);
  }, [pinned, hover]);

  // Hint ("Hover/Tap a card to see it work"): hidden while a card is open. While the section is
  // idle it comes back now and then as a heads-up: shown for a while, then away, on repeat.
  useEffect(() => {
    if (active) return setHint(false);
    let on = false;
    let timer = window.setTimeout(function cycle() {
      on = !on;
      setHint(on);
      timer = window.setTimeout(cycle, on ? HINT_SHOW : HINT_AWAY);
    }, HINT_FIRST);
    return () => window.clearTimeout(timer);
  }, [active]);

  const focus: Focus = {
    modeOf: id => (active === id ? 'open' : !active && idle === id ? 'peek' : 'rest'),
    someoneOpen: active !== null,
    offOf: id => isPhone && PHONE_TURNS.includes(id) && id !== active && id !== PHONE_TURNS[turn],
    hoverIn: id => {
      window.clearTimeout(hoverTimer.current);
      if (id === resting.current || performance.now() < scrollingUntil.current) return;
      hoverTimer.current = window.setTimeout(() => setHover(id), HOVER_IN);
    },
    hoverOut: id => {
      window.clearTimeout(hoverTimer.current);
      resting.current = null;
      hoverTimer.current = window.setTimeout(() => setHover(h => (h === id ? null : h)), HOVER_OUT);
    },
    toggle: id => {
      window.clearTimeout(hoverTimer.current);
      if (active === id) {
        setPinned(p => (p === id ? null : p));
        setHover(null);
        resting.current = id;
      } else {
        setPinned(id);
      }
    },
  };

  useEffect(() => () => window.clearTimeout(hoverTimer.current), []);

  // Tapping outside or pressing Escape puts an opened card back.
  useEffect(() => {
    if (!active) return;
    const out = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setPinned(null);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinned(null);
        setHover(null);
      }
    };
    // Scrolling the page away (more than a nudge) puts it back too. The card stays closed even
    // if the mouse is still over it, until the mouse leaves and comes back.
    const openedAt = window.scrollY;
    const scroll = () => {
      if (Math.abs(window.scrollY - openedAt) < SCROLL_CLOSE) return;
      resting.current = active;
      setPinned(null);
      setHover(null);
    };
    document.addEventListener('pointerdown', out);
    document.addEventListener('keydown', esc);
    window.addEventListener('scroll', scroll, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', out);
      document.removeEventListener('keydown', esc);
      window.removeEventListener('scroll', scroll);
    };
  }, [active]);

  // While the page is scrolling, cards passing under a still mouse don't open.
  useEffect(() => {
    const mark = () => (scrollingUntil.current = performance.now() + 250);
    window.addEventListener('scroll', mark, { passive: true });
    return () => window.removeEventListener('scroll', mark);
  }, []);

  // Idle: while nobody is using the section and it's on screen, a random card plays its little
  // loop now and then (never the same card twice in a row). Stops the moment someone hovers or taps.
  useEffect(() => {
    const el = root.current;
    if (!el || active || reduce) return setIdle(null);
    let timer = 0;
    let visible = true;
    let last: CardId | null = null;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);
    const wait = (ms: number) => (timer = window.setTimeout(run, ms));
    const run = () => {
      if (!visible || document.hidden) return wait(1500);
      const shown = Array.from(el.querySelectorAll<HTMLElement>('[data-card]'))
        .filter(n => n.offsetParent !== null && !n.dataset.off)
        .map(n => n.dataset.card as CardId)
        .filter(id => id !== last);
      const id = shown[Math.floor(Math.random() * shown.length)];
      if (!id) return wait(IDLE_GAP[0]);
      last = id;
      setIdle(id);
      timer = window.setTimeout(() => {
        setIdle(null);
        wait(IDLE_GAP[0] + Math.random() * (IDLE_GAP[1] - IDLE_GAP[0]));
      }, PEEK_LEN[id]);
    };
    wait(IDLE_FIRST);
    return () => {
      window.clearTimeout(timer);
      io.disconnect();
      setIdle(null);
    };
  }, [active, reduce]);

  // Parallax: layers sit exactly where they're laid out when the collage is centred on screen,
  // and drift by (distance from centre) × depth as it scrolls past.
  useEffect(() => {
    const el = root.current;
    if (!el || reduce) return;
    const layers = Array.from(el.querySelectorAll<HTMLElement>('[data-depth]'));
    let frame = 0;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return; // off screen: leave them be
      const fromCentre = Math.max(-400, Math.min(400, r.top + r.height / 2 - window.innerHeight / 2));
      for (const layer of layers) {
        const depth = Number(layer.dataset.depth);
        layer.style.transform = `translate3d(0, ${(fromCentre * depth).toFixed(1)}px, 0)`;
      }
    };
    const on = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
      // Less movement switched on: put the layers back where they're laid out.
      for (const layer of layers) layer.style.transform = '';
    };
  }, [reduce]);

  return (
    <FocusCtx.Provider value={focus}>
      <div
        ref={root}
        role="group"
        aria-label={t('Preview of eKapitan. Choose a card to see it work.')}
        // isolate: the cards' stacking (an open card on z-40) stays inside the collage, so it can
        // never cover the sticky navbar.
        className="relative isolate h-[500px] sm:h-[540px] lg:h-[580px] select-none"
      >
        {/* Backdrop */}
        <div aria-hidden="true" className="absolute inset-x-[4%] inset-y-[6%] rounded-banner bg-mist" />

        <Layer id="court" label={t('Court reservation: pick a day and time')} depth={0.05} tilt={3} entrance={[240, 28]} className="top-0 right-0" size="w-[72%] sm:w-[52%]" openSize="w-[96%] sm:w-[80%]">
          {mode => <CourtCard mode={mode} />}
        </Layer>

        <Layer
          id="report"
          label={t("Report a concern: follow it until it's resolved")}
          depth={0.12}
          tilt={-2}
          entrance={[320, 36]}
          className="top-0 right-0 sm:top-auto sm:bottom-[6%]"
          size="w-[72%] sm:w-[50%]"
          openSize="w-[96%] sm:w-[82%]"
        >
          {mode => <ReportCard mode={mode} />}
        </Layer>

        <Layer
          id="documents"
          label={t('Documents: request a certificate')}
          depth={0}
          entrance={[100, 40]}
          z="z-10"
          className="top-[56px] left-0 sm:top-[17%]"
          size="w-full sm:w-[76%]"
          openSize="w-full sm:w-[90%]"
        >
          {mode => <DocumentsCard mode={mode} />}
        </Layer>

        <Layer
          id="kap"
          label={t('Ask Kap: ask a question')}
          depth={-0.06}
          entrance={[560, 18]}
          z="sm:z-20"
          float="float-slower"
          className="top-0 right-0 sm:right-auto sm:left-[2%]"
          size="w-[72%] sm:w-[42%]"
          openSize="w-[96%] sm:w-[76%]"
        >
          {mode => <KapCard mode={mode} />}
        </Layer>

        <Layer
          id="sms"
          label={t("Text updates: get a message when it's ready")}
          depth={0.18}
          entrance={[680, 16]}
          z="z-20"
          float="float-slow"
          className="bottom-0 right-2 sm:right-auto sm:bottom-0 sm:left-[4%]"
          size="w-[16.5rem]"
          openSize="w-[94%] sm:w-[74%]"
        >
          {mode => <SmsCard mode={mode} />}
        </Layer>
      </div>

      {/* A quiet hint that drifts in and out while nobody is using the section */}
      <p
        aria-hidden="true"
        className={`mt-3 text-center text-label text-muted transition-[opacity,translate] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]
          ${hint ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1'}`}
      >
        <span className="hidden [@media(hover:hover)]:inline">{t('Hover over a card to see it work')}</span>
        <span className="[@media(hover:hover)]:hidden">{t('Tap a card to see it work')}</span>
      </p>
    </FocusCtx.Provider>
  );
};
