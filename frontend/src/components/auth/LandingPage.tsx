import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock,
  ListOrdered,
  Sparkles,
  Users,
  FileCheck2,
  Landmark,
  Languages,
  Megaphone,
  MessageSquareText,
  Phone,
  ScanSearch,
  ShieldCheck,
  Smartphone,
  TriangleAlert,
  Type,
  UserCheck,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useLessMotion, usePreferences } from '../../context/PreferencesContext';
import { useT } from '../../i18n';
import { SteadyText } from '../../i18n/SteadyText';
import { InstallApp } from './landing/InstallApp';
import { useBarangay } from '../../context/BarangayContext';
import { HALL_PHONE } from '../../config/barangay';
import { Button, LogoMark, Reveal } from '../ui';
import { takePendingAuthScreen, type AuthScreen } from '../public/publicNav';
import { AuthDialog, type Role } from './AuthDialog';
import { TAGLINE } from '../../config/brand';
import { HeroCollage } from './landing/HeroCollage';
import { FeatureTour } from './landing/FeatureTour';
import { LegalSheet } from '../legal/LegalSheet';
import { LEGAL_DOCS, type LegalDocId } from '../legal/legalDocs';

/*
 * Landing page. Palette: white + navy only, with mist (#F5F7FA) for alternating sections and
 * hairline borders. Green appears only where something is "ready". No barangay is named here.
 *
 * Story, top to bottom: tagline + a rotating glimpse of every feature → a scroll-driven tour that
 * explains each one → what guests can do without an account → who it's built for → how it works →
 * questions → sign up. Every block uses the two-way <Reveal> (docs/DESIGN.md section 8).
 *
 * Wording (docs/DESIGN.md section 7): "Sign up", "Sign in", "Continue as guest". No other phrasings.
 */

type IconC = React.ComponentType<{ className?: string; strokeWidth?: number }>;

const GUEST_ACTIONS: { title: string; text: string; icon: IconC; tab: string }[] = [
  { title: 'Report a concern', text: 'Flag a problem on your street.', icon: TriangleAlert, tab: 'complaints' },
  { title: 'Track a request', text: 'Look up any reference number.', icon: ScanSearch, tab: 'tracking' },
  { title: 'Verify a document', text: 'Check a printed certificate.', icon: FileCheck2, tab: 'qr_verify' },
  { title: 'Read announcements', text: 'Advisories, events and schedules.', icon: Megaphone, tab: 'announcements' },
  { title: 'Meet your officials', text: 'Who leads and how to reach them.', icon: Landmark, tab: 'officials_directory' },
  { title: 'Ask Kap', text: 'Fees, requirements and hours.', icon: MessageSquareText, tab: 'ai_assistant' },
];

/** Phones show the guest actions in two groups. */
const GUEST_GROUPS: { label: string; tabs: string[] }[] = [
  { label: 'Get things done', tabs: ['complaints', 'tracking', 'qr_verify'] },
  { label: 'Stay informed', tabs: ['announcements', 'officials_directory', 'ai_assistant'] },
];

/** Short legal labels for the phone footer. */
const LEGAL_SHORT: Record<LegalDocId, string> = { privacy_policy: 'Privacy', terms: 'Terms', privacy_notice: 'Data notice' };

const BUILT_FOR: { title: string; text: string; icon: IconC }[] = [
  { title: 'Large, clear text', text: 'A Large text switch makes everything bigger.', icon: Type },
  { title: 'Any phone, no app', text: 'Runs in the browser. Nothing to download.', icon: Smartphone },
  { title: 'English and Filipino', text: 'Ask Kap understands English, Tagalog and Taglish.', icon: Languages },
  { title: 'Your data stays yours', text: 'Used only for your request, under the Data Privacy Act.', icon: ShieldCheck },
  { title: 'Verified residents', text: 'Staff check every account before it opens.', icon: UserCheck },
  { title: 'Genuine documents', text: 'Each document has a code anyone can check.', icon: FileCheck2 },
];

const STEPS = [
  { title: 'Sign up', text: 'Add your details and set a password. Staff verify you.' },
  { title: 'Send your request', text: 'Pick a service, fill in a short form, get a reference number.' },
  { title: 'Claim it at the hall', text: 'We text you when it is ready. Bring a valid ID.' },
];

const FAQS = [
  {
    q: 'Do I pay online?',
    a: 'No. Fees are shown when you make a request and paid at the barangay hall when you claim it. Printing is free for residents, and some certificates are free or can be waived.',
  },
  { q: 'Who can sign up?', a: 'Residents of the barangay. Staff check your details before your account opens, and you get a text when it is ready.' },
  {
    q: 'Can I use eKapitan without an account?',
    a: 'Yes. Anyone can report a concern, track a request by its reference number, verify a document, read announcements, see the officials and ask Kap.',
  },
  { q: 'How will I know when my request is ready?', a: 'Its status updates in My Requests, and we send a text message to your mobile number.' },
  {
    q: 'Is my information safe?',
    a: 'Your details are used only to act on your request, as required by the Data Privacy Act of 2012. Residents only see their own requests, and you can hide your name from a person you report.',
  },
  { q: 'What if I need help using it?', a: 'Turn on Large text from the menu, or visit the barangay hall on weekdays, 8:00 AM to 5:00 PM. Staff can help you.' },
];

/** Phones: buttons stay at the 44px touch minimum but drop the desktop bulk (48px, wide padding, 16px label). */
const PHONE_BTN = 'max-sm:min-h-11 max-sm:px-5 max-sm:text-[0.9375rem]';

/** Contact the hall: what is known for sure (hours), and the two ways to reach someone online. */
const HALL_INFO = [
  { icon: Clock, title: 'Office hours', text: 'Weekdays, 8:00 AM to 5:00 PM.' },
  { icon: FileCheck2, title: 'Document pick-up', text: 'Weekdays, 1:00 PM to 4:00 PM. Bring a valid ID.' },
];
const HALL_LINKS = [
  { icon: MessageSquareText, title: 'Ask Kap, any time', text: 'Requirements, fees and hours.', tab: 'ai_assistant' },
  { icon: Landmark, title: 'Meet your officials', text: 'Who leads and how to reach them.', tab: 'officials_directory' },
];
/** "(049) 123 4567" → "tel:0491234567" */
const telHref = (n: string) => 'tel:' + n.replace(/[^d+]/g, '');

const PROMISES = ['No app to install', 'Works on any phone', 'Staff-verified accounts'];

const NAV: [string, string][] = [
  ['Features', 'features'],
  ['For guests', 'guests'],
  ['How it works', 'how-it-works'],
  ['FAQ', 'faq'],
];

/** Icons for the page links in the phone menu. */
const NAV_ICONS: Record<string, React.ComponentType<{ className?: string; strokeWidth?: number; 'aria-hidden'?: boolean | 'true' }>> = {
  features: Sparkles,
  guests: Users,
  'how-it-works': ListOrdered,
  faq: CircleHelp,
};

/** One item in the phone menu: rises a little as it fades in. */
const menuItemMotion = {
  hidden: { opacity: 0, y: 12 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.23, 1, 0.32, 1] as [number, number, number, number] } },
  // Closing: everything leaves at once, a touch upward, slightly ahead of the panel folding away
  exit: { opacity: 0, y: -8, transition: { duration: 0.16, ease: [0.4, 0, 1, 1] as [number, number, number, number] } },
};

/** Remembers where you were on the landing page, so a refresh doesn't jump to the top. */
const SCROLL_KEY = 'ekapitan:landing-scroll';
const readScroll = () => {
  try {
    return Number(sessionStorage.getItem(SCROLL_KEY)) || 0;
  } catch {
    return 0;
  }
};
const writeScroll = (y: number | null) => {
  try {
    if (y === null) sessionStorage.removeItem(SCROLL_KEY);
    else sessionStorage.setItem(SCROLL_KEY, String(Math.round(y)));
  } catch {
    /* private mode: nothing to remember */
  }
};

const useScrollMemory = () => {
  // Restore before the first paint, so there is no visible jump.
  useLayoutEffect(() => {
    const prev = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    const y = readScroll();
    if (y) window.scrollTo(0, y);
    let t = 0;
    const save = () => writeScroll(window.scrollY);
    const onScroll = () => {
      window.clearTimeout(t);
      t = window.setTimeout(save, 120);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', save);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', save);
      history.scrollRestoration = prev;
    };
  }, []);
};

/** Header state: scrolled past the top, and how far down the page you are (0–1). */
const useScrollProgress = () => {
  const bar = useRef<HTMLSpanElement>(null);
  const [scrolled, setScrolled] = useState(false);
  // Phones: the scroll hint stays until you have scrolled a third of a screen, so the gap below it never looks empty
  const [pastCue, setPastCue] = useState(false);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      // Write the transform directly: no React render per scroll frame.
      if (bar.current) bar.current.style.transform = `scaleX(${p})`;
      setScrolled(window.scrollY > 8);
      setPastCue(window.scrollY > window.innerHeight * 0.35);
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
    };
  }, []);
  return { bar, scrolled, pastCue };
};

const scrollToId = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

/** Section opener: small label, title, optional supporting line. */
const SectionHeading: React.FC<{ label: string; title: string; text?: string; id: string; center?: boolean }> = ({
  label,
  title,
  text,
  id,
  center,
}) => {
  const t = useT();
  return (
  <div className={`max-w-[42rem] max-sm:mx-auto max-sm:text-center ${center ? 'mx-auto text-center' : ''}`}>
    <Reveal as="p" y={10} className="text-caption font-semibold uppercase tracking-[0.1em] text-navy-ink/70 sm:text-muted">
      {t(label)}
    </Reveal>
    <Reveal delay={60} y={16}>
      <h2 id={id} className="mt-2 sm:mt-3 text-[1.625rem] sm:text-[2.25rem] leading-[1.15] sm:leading-[1.12] font-semibold text-navy-ink tracking-[-0.015em] text-balance">
        {t(title)}
      </h2>
    </Reveal>
    {text && (
      <Reveal as="p" delay={120} y={10} className="hidden sm:block mt-4 text-muted text-[1.0625rem] leading-relaxed">
        {t(text)}
      </Reveal>
    )}
  </div>
  );
};

/**
 * One question. The answer's row grows from 0fr to 1fr (a height animation that works in every
 * browser) while the text fades in; closing plays the same in reverse. Closed answers are inert.
 */
const FaqItem: React.FC<{ q: string; a: string }> = ({ q, a }) => {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="border-b border-hairline">
      <h3>
        <button
          type="button"
          id={`${id}-q`}
          aria-expanded={open}
          aria-controls={`${id}-a`}
          onClick={() => setOpen(o => !o)}
          className="group w-full flex items-center justify-between gap-4 min-h-14 py-4 text-left cursor-pointer text-[1.0625rem] font-semibold text-navy-ink"
        >
          {q}
          <span
            aria-hidden="true"
            className={`w-8 h-8 shrink-0 rounded-full grid place-items-center transition-[rotate,background-color,color] duration-300 ease-out-strong
              ${open ? 'rotate-180 bg-navy text-white' : 'bg-mist text-navy-ink group-hover:bg-navy-tint'}`}
          >
            <ChevronDown className="w-4 h-4" />
          </span>
        </button>
      </h3>
      <div
        id={`${id}-a`}
        role="region"
        aria-labelledby={`${id}-q`}
        inert={!open}
        className={`grid transition-[grid-template-rows] duration-300 ease-out-strong motion-reduce:transition-none
          ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
      >
        <div className="overflow-hidden">
          <p
            className={`text-meta text-muted pb-5 pr-12 leading-relaxed transition-[opacity,translate] duration-300 ease-out-strong motion-reduce:transition-none
              ${open ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-1'}`}
          >
            {a}
          </p>
        </div>
      </div>
    </div>
  );
};

const Container: React.FC<{ className?: string; children: React.ReactNode }> = ({ className = '', children }) => (
  <div className={`max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-10 ${className}`}>{children}</div>
);

const FooterLink: React.FC<{ onClick: () => void; children: React.ReactNode; disabled?: boolean }> = ({ onClick, children, disabled }) => (
  <li>
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="min-h-10 text-meta text-muted hover:text-navy-ink cursor-pointer transition-colors text-left"
    >
      {children}
    </button>
  </li>
);

/**
 * English / Filipino. Saved like the app's own language setting, so it carries on after signing in.
 * Each option is a full 44px target; the navy pill slides to the chosen one.
 */
const LanguageSwitch: React.FC<{ value: 'en' | 'fil'; onChange: (v: 'en' | 'fil', el: Element | null) => void; label: string }> = ({
  value,
  onChange,
  label,
}) => (
  <div role="group" aria-label={label} className="relative shrink-0 grid grid-cols-2 rounded-full bg-mist border border-hairline text-caption font-bold">
    <span
      aria-hidden="true"
      className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-navy shadow-[0_1px_3px_rgb(18_48_79/0.25)]
        transition-transform duration-200 ease-out-strong ${value === 'fil' ? 'translate-x-full' : 'translate-x-0'}`}
    />
    {([
      ['en', 'EN', 'English'],
      ['fil', 'FIL', 'Filipino'],
    ] as const).map(([code, short, name]) => (
      <button
        key={code}
        type="button"
        lang={code}
        aria-label={name}
        aria-pressed={value === code}
        onClick={e => value !== code && onChange(code, e.currentTarget)}
        className={`relative z-10 min-h-11 min-w-11 px-2.5 rounded-full cursor-pointer transition-colors duration-200 ${value === code ? 'text-white' : 'text-muted hover:text-navy-ink'}`}
      >
        {short}
      </button>
    ))}
  </div>
);

export const LandingPage: React.FC = () => {
  const { setIsAuthenticated, switchUserRole, setActiveTab, passwordRecovery } = useBarangay();
  const [busy, setBusy] = useState<Role | null>(null);
  // Arriving from the public site's Sign in / Sign up opens the dialog on that tab.
  const [auth, setAuth] = useState<AuthScreen | null>(takePendingAuthScreen);
  // Opened from the "Reset password" email: go straight to choosing a new password.
  useEffect(() => {
    if (passwordRecovery) setAuth('login');
  }, [passwordRecovery]);
  const [legal, setLegal] = useState<LegalDocId | null>(null);
  const closeAuth = useCallback(() => setAuth(null), []);
  const { bar, scrolled, pastCue } = useScrollProgress();
  useScrollMemory();
  const reduceMotion = useLessMotion();

  // Is the hero's Sign up on screen? While it is, the header doesn't repeat it.
  const heroCta = useRef<HTMLDivElement>(null);
  const [heroCtaInView, setHeroCtaInView] = useState(true);
  useEffect(() => {
    const el = heroCta.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setHeroCtaInView(e.isIntersecting), { rootMargin: '-72px 0px 0px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Phone menu: focus its first link on open; Escape or a wider screen closes it.
  const [menuOpen, setMenuOpen] = useState(false);
  const firstMenuItem = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    firstMenuItem.current?.focus({ preventScroll: true });
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    const wide = window.matchMedia('(min-width: 1024px)');
    const onWide = () => wide.matches && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    wide.addEventListener('change', onWide);
    return () => {
      html.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      wide.removeEventListener('change', onWide);
    };
  }, [menuOpen]);

  /** Enter the app as a role; guests can land on a specific public page. Next visit starts at the top. */
  const go = (role: Role, tab?: string) => {
    setBusy(role);
    setTimeout(() => {
      writeScroll(null);
      switchUserRole(role);
      if (tab) setActiveTab(tab);
      setIsAuthenticated(true);
      setBusy(null);
    }, 500);
  };

  const t = useT();
  const { prefs, setPref } = usePreferences();
  const guestLabel = busy === 'guest' ? t('Opening…') : t('Continue as guest');
  /*
   * Filipino's full "Magpatuloy bilang guest" doesn't fit beside Sign up on a phone, so phones show
   * the short form there (as the bottom bar does) and the row keeps the English layout.
   */
  const guestButtonLabel =
    busy === 'guest' ? (
      guestLabel
    ) : prefs.language === 'fil' ? (
      <>
        <span className="sm:hidden">Bilang guest</span>
        <span className="max-sm:hidden">
          <SteadyText text="Continue as guest" />
        </span>
      </>
    ) : (
      <SteadyText text="Continue as guest" />
    );

  return (
    <>
      <div className="min-h-svh flex flex-col bg-surface text-ink" inert={auth !== null}>
        {/* Keyboard users can jump past the header straight to the page */}
        <a
          href="#top"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-control focus:bg-navy focus:text-white focus:px-4 focus:py-2.5 focus:text-meta focus:font-semibold"
        >
          {t('Skip to content')}
        </a>
        {/* ---------- Header ---------- */}
        <header
          className={`sticky top-0 z-40 bg-surface border-b transition-[border-color,box-shadow] duration-200
            ${scrolled || menuOpen ? 'border-hairline shadow-[0_1px_12px_rgb(18_48_79/0.06)]' : 'border-transparent'}`}
        >
          <Container className="h-16 sm:h-[72px] flex items-center gap-2 sm:gap-3">
            <a
              href="#top"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2.5 min-h-11 rounded-control mr-auto lg:mr-0"
              aria-label={t('eKapitan, back to top')}
            >
              <LogoMark size={36} animate />
              <span className="font-display text-xl font-bold text-navy-ink">eKapitan</span>
            </a>
            <nav aria-label={t('Page')} className="hidden lg:flex items-center gap-1 mx-auto">
              {NAV.map(([label, id]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => scrollToId(id)}
                  className="min-h-11 px-2.5 xl:px-3 whitespace-nowrap rounded-control text-meta font-semibold text-muted hover:text-navy-ink hover:bg-mist cursor-pointer transition-colors"
                >
                  <SteadyText text={label} />
                </button>
              ))}
            </nav>
            <LanguageSwitch value={prefs.language} onChange={(v, el) => setPref('language', v, el)} label={t('Language')} />
            <span className="hidden sm:contents">
              <Button variant="outline" size="sm" className="whitespace-nowrap" onClick={() => setAuth('login')}>
                <SteadyText text="Sign in" />
              </Button>
            </span>
            {/* Tablets and up: Sign up fades in once the hero's own Sign up has scrolled away.
                Its space is always kept, so nothing beside it moves. Phones get the bottom bar instead. */}
            <span
              inert={heroCtaInView}
              className={`hidden sm:block transition-[opacity,scale,translate] duration-300 ease-out-strong
                ${heroCtaInView ? 'opacity-0 scale-90 translate-y-1 pointer-events-none' : 'opacity-100 scale-100 translate-y-0'}`}
            >
              <Button variant="brand" size="sm" className="whitespace-nowrap" onClick={() => setAuth('register')}>
                <SteadyText text="Sign up" />
              </Button>
            </span>
            {/* Menu button: three lines that fold into an X */}
            <button
              type="button"
              onClick={() => setMenuOpen(o => !o)}
              aria-expanded={menuOpen}
              aria-controls="landing-menu"
              aria-label={menuOpen ? t('Close menu') : t('Open menu')}
              className="lg:hidden -mr-2 w-11 h-11 grid place-items-center rounded-full text-navy-ink hover:bg-mist cursor-pointer
                transition-[background-color,scale] duration-150 ease-out-strong active:scale-[0.92]"
            >
              <span aria-hidden="true" className="relative block w-[22px] h-4">
                {[0, 1, 2].map(i => (
                  <span
                    key={i}
                    className="absolute left-0 right-0 h-[2.5px] rounded-full bg-current transition-[transform,opacity] duration-300 ease-out-strong motion-reduce:transition-none"
                    style={{
                      top: i * 6.75,
                      transform: menuOpen
                        ? i === 0
                          ? 'translateY(6.75px) rotate(45deg)'
                          : i === 2
                            ? 'translateY(-6.75px) rotate(-45deg)'
                            : 'scaleX(0)'
                        : 'none',
                      opacity: menuOpen && i === 1 ? 0 : 1,
                    }}
                  />
                ))}
              </span>
            </button>
          </Container>

          {/* Reading progress */}
          <span aria-hidden="true" className={`absolute left-0 right-0 -bottom-px h-0.5 overflow-hidden transition-opacity ${menuOpen ? 'opacity-0' : ''}`}>
            <span ref={bar} className="block h-full bg-navy origin-left" style={{ transform: 'scaleX(0)' }} />
          </span>
        </header>

        {/* Phones and tablets: full-screen menu under the header. Links rise in one after another;
            the account actions sit at the bottom, where a thumb reaches. */}
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              key="menu"
              id="landing-menu"
              className="lg:hidden fixed inset-x-0 top-16 sm:top-[72px] bottom-0 z-30 bg-surface flex flex-col"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, clipPath: 'inset(0 0 100% 0)' }}
              animate={{ opacity: 1, clipPath: 'inset(0 0 0% 0)', transition: { duration: 0.34, ease: [0.32, 0.72, 0, 1] } }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, clipPath: 'inset(0 0 100% 0)', transition: { duration: 0.24, delay: 0.06, ease: [0.4, 0, 1, 1] } }}
            >
              <motion.nav
                aria-label={t('Menu')}
                className="flex-1 overflow-y-auto px-4 sm:px-6 pt-5"
                initial="hidden"
                animate="shown"
                exit="exit"
                variants={{ shown: { transition: { staggerChildren: 0.045, delayChildren: 0.08 } } }}
              >
                <motion.p variants={menuItemMotion} className="text-label font-semibold uppercase tracking-[0.1em] text-muted mb-2">
                  {t('On this page')}
                </motion.p>
                <ul className="grid gap-1">
                  {NAV.map(([label, id], i) => {
                    const Icon = NAV_ICONS[id];
                    return (
                      <motion.li key={id} variants={menuItemMotion}>
                        <button
                          ref={i === 0 ? firstMenuItem : undefined}
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            window.setTimeout(() => scrollToId(id), 260);
                          }}
                          className="w-full min-h-14 px-2 -mx-2 flex items-center gap-4 rounded-tile text-left cursor-pointer
                            hover:bg-mist active:bg-mist active:scale-[0.99] transition-[background-color,scale] duration-150"
                        >
                          <span className="w-11 h-11 shrink-0 rounded-full grid place-items-center bg-navy-tint text-navy-ink">
                            <Icon className="w-5 h-5" strokeWidth={1.9} aria-hidden="true" />
                          </span>
                          <span className="flex-1 text-[1.1875rem] font-semibold text-ink">{t(label)}</span>
                          <ChevronRight className="w-5 h-5 text-muted" aria-hidden="true" />
                        </button>
                      </motion.li>
                    );
                  })}
                </ul>
                <motion.div variants={menuItemMotion} className="mt-4 pt-4 border-t border-hairline empty:hidden">
                  <InstallApp variant="menu" onBeforeOpen={() => setMenuOpen(false)} />
                </motion.div>
              </motion.nav>
              <motion.div
                className="px-4 sm:px-6 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-hairline grid grid-cols-2 gap-2.5"
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.3, delay: 0.18, ease: [0.23, 1, 0.32, 1] } }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, transition: { duration: 0.16, ease: [0.4, 0, 1, 1] } }}
              >
                <Button
                  variant="outline"
                  fullWidth
                  className={PHONE_BTN}
                  onClick={() => {
                    setMenuOpen(false);
                    setAuth('login');
                  }}
                >
                  {t('Sign in')}
                </Button>
                <Button
                  variant="brand"
                  fullWidth
                  className={PHONE_BTN}
                  onClick={() => {
                    setMenuOpen(false);
                    setAuth('register');
                  }}
                >
                  {t('Sign up')}
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    go('guest');
                  }}
                  disabled={!!busy}
                  className="col-span-2 min-h-11 text-meta font-semibold text-navy-ink underline-offset-4 hover:underline cursor-pointer disabled:text-muted"
                >
                  {guestLabel}
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Phones: once the hero's buttons are gone, the account actions float at the bottom */}
        <AnimatePresence>
          {!heroCtaInView && !menuOpen && (
            <motion.div
              key="cta-bar"
              role="group"
              aria-label={t('Get started')}
              className="sm:hidden fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 h-14 pl-2 pr-1.5 rounded-full flex items-center gap-1
                bg-navy-panel border border-navy-panel-line text-white shadow-[0_12px_32px_-10px_rgb(18_48_79/0.55)]"
              initial={reduceMotion ? { opacity: 0 } : { y: '110%' }}
              animate={reduceMotion ? { opacity: 1 } : { y: 0, transition: { type: 'spring', stiffness: 420, damping: 38 } }}
              exit={reduceMotion ? { opacity: 0 } : { y: '110%', transition: { duration: 0.2, ease: [0.4, 0, 1, 1] } }}
            >
              <button
                type="button"
                onClick={() => go('guest')}
                disabled={!!busy}
                className="mr-auto min-h-11 px-2.5 rounded-full text-[0.8125rem] font-semibold text-white/75 whitespace-nowrap
                  active:bg-white/10 active:text-white transition-colors cursor-pointer disabled:opacity-60"
              >
                {/* Filipino's full label doesn't fit beside two buttons on a phone; the bar uses the short form */}
                {busy !== 'guest' && prefs.language === 'fil' ? 'Bilang guest' : guestLabel}
              </button>
              <button
                type="button"
                onClick={() => setAuth('login')}
                className="min-h-11 px-3 whitespace-nowrap rounded-full text-meta font-semibold text-white active:bg-white/10 active:scale-[0.97] transition-[background-color,scale] duration-150 cursor-pointer"
              >
                {t('Sign in')}
              </button>
              <button
                type="button"
                onClick={() => setAuth('register')}
                className="min-h-11 px-4 whitespace-nowrap rounded-full text-meta font-semibold bg-white text-navy-ink active:scale-[0.97] transition-[scale] duration-150 cursor-pointer
                  dark:bg-navy dark:text-white"
              >
                {t('Sign up')}
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <main id="top" className="flex-1">
          {/* ---------- Hero: the promise + a glimpse of everything ---------- */}
          <section className="relative" aria-label={t('Introduction')}>
          <Container className="sm:min-h-[calc(100svh-72px)] pb-14 sm:py-14 lg:pt-10 lg:pb-20 grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] content-center gap-8 sm:gap-12 lg:gap-12 items-center">
            {/* Phones: exactly one screen tall (under the header), everything centred, a scroll hint at the bottom */}
            <div className="min-w-0 max-sm:relative max-sm:min-h-[calc(100svh-64px)] max-sm:flex max-sm:flex-col max-sm:items-center max-sm:justify-center max-sm:text-center max-sm:pb-20">
              <Reveal y={0} rootMargin="0px">
                <h1 className="text-[2.5rem] sm:text-[3.5rem] lg:text-[3.625rem] xl:text-[4.125rem] leading-[1.04] lg:whitespace-nowrap font-bold text-navy-ink tracking-[-0.02em]">
                  <span className="block overflow-hidden pb-1">
                    <span className="reveal-line">{t('Your barangay,')}</span>
                  </span>
                  {/* Bottom padding in em so the underline always fits inside the clip, at any text size */}
                  <span className="block overflow-hidden pb-[0.16em]">
                    <span className="reveal-line" style={{ '--line-delay': '110ms' } as React.CSSProperties}>
                      {/* inline-block: the underline spans the words, not the whole column */}
                      <span className="relative inline-block">
                        {t('a tap away.')}
                        {/* Draws under the words once the line is in; stops before the period.
                            Uses the heading's own color, so it shows in light and dark mode. */}
                        <span aria-hidden="true" className="hero-underline absolute left-0 right-[0.3em] -bottom-[0.06em] h-[0.08em] rounded-full bg-current opacity-25" />
                      </span>
                    </span>
                  </span>
                </h1>
              </Reveal>
              <Reveal as="p" delay={180} y={12} rootMargin="0px" className="mt-5 sm:mt-6 text-[1.0625rem] sm:text-[1.3125rem] leading-relaxed text-muted max-w-[34rem] max-sm:max-w-[19rem]">
                <span className="sm:hidden">{t('Request documents, report concerns and track it all from your phone.')}</span>
                <span className="hidden sm:inline">
                  {t('eKapitan brings the barangay hall to your phone. Request certificates, report concerns, book the court, send print jobs and ask questions, then follow every request until it is ready.')}
                </span>
              </Reveal>

              <div ref={heroCta}>
                <Reveal delay={260} y={10} rootMargin="0px" className="mt-8 sm:mt-9 flex flex-wrap justify-center sm:justify-start gap-2.5 sm:gap-3">
                  <Button variant="brand" className={PHONE_BTN} onClick={() => setAuth('register')}>
                    <SteadyText text="Sign up" />
                  </Button>
                  <Button variant="outline" className={PHONE_BTN} onClick={() => go('guest')} disabled={!!busy}>
                    {guestButtonLabel}
                  </Button>
                </Reveal>
              </div>
              <Reveal as="p" delay={320} y={8} rootMargin="0px" className="hidden sm:block mt-5 text-meta text-muted">
                {t('Guests can report, track, verify and read announcements without an account.')}
              </Reveal>

              {/* Phones: the header has no room for Sign in, so returning residents find it here */}
              <Reveal as="p" delay={340} y={8} rootMargin="0px" className="sm:hidden mt-3 text-meta">
                <span className="text-muted">{t('Already have an account?')} </span>
                <button
                  type="button"
                  onClick={() => setAuth('login')}
                  className="inline-flex items-center min-h-11 font-semibold text-navy-ink underline-offset-4 hover:underline cursor-pointer"
                >
                  {t('Sign in')}
                </button>
              </Reveal>

              <ul className="mt-6 sm:mt-8 sm:pt-6 sm:border-t sm:border-hairline flex flex-wrap justify-center sm:justify-start gap-x-4 sm:gap-x-6 gap-y-2 sm:gap-y-3 text-caption sm:text-meta text-muted">
                {PROMISES.map((p, i) => (
                  <Reveal as="li" key={p} delay={380 + i * 50} y={6} rootMargin="0px" className="inline-flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-navy-ink" strokeWidth={2.5} aria-hidden="true" />
                    <SteadyText text={p} align="start" />
                  </Reveal>
                ))}
              </ul>

              {/* Phones: scroll hint, same nod as the desktop cue; fades once you scroll */}
              <button
                type="button"
                onClick={() => document.getElementById('hero-preview')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                tabIndex={pastCue ? -1 : 0}
                aria-label={t('Scroll to see eKapitan at work')}
                className={`sm:hidden absolute bottom-8 left-1/2 -translate-x-1/2 px-3 py-1 text-caption font-semibold text-muted cursor-pointer animate-fade [animation-delay:900ms]
                  ${pastCue ? 'pointer-events-none' : ''}`}
              >
                {/* The button fades in once; this inner span fades out on scroll (the keyframe would pin opacity otherwise) */}
                <span className={`block transition-opacity duration-300 ${pastCue ? 'opacity-0' : 'opacity-100'}`}>
                <span className="cue-nod flex flex-col items-center gap-2">
                  {t('Scroll to explore')}
                  <span className="w-9 h-9 rounded-full grid place-items-center border border-hairline bg-surface text-navy-ink">
                    <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  </span>
                </span>
                </span>
              </button>
            </div>

            {/* Phones: the cards are their own section, set apart by a full-width divider */}
            <div id="hero-preview" className="min-w-0 scroll-mt-24 max-sm:-mx-4 max-sm:px-4 max-sm:pt-14 max-sm:border-t max-sm:border-hairline">
              <HeroCollage />
            </div>
          </Container>

          {/* Scroll cue: only where the hero fits one screen */}
          <button
            type="button"
            onClick={() => scrollToId('features')}
            tabIndex={scrolled ? -1 : 0}
            className={`group hidden lg:flex absolute bottom-5 left-1/2 -translate-x-1/2 flex-col items-center gap-2 px-3 py-1 text-meta font-semibold text-muted hover:text-navy-ink cursor-pointer transition-colors animate-fade [animation-delay:1200ms]
              ${scrolled ? 'pointer-events-none' : ''}`}
          >
            {/* Fades away once you start scrolling. */}
            <span
              className={`flex flex-col items-center transition-[opacity,translate] duration-300 ease-out-strong
                ${scrolled ? 'opacity-0 translate-y-2' : 'opacity-100 translate-y-0'}`}
            >
              {/* The words and the circle nod together as one piece; the arrow has no motion of its own */}
              <span className="cue-nod flex flex-col items-center gap-2 group-hover:[animation-play-state:paused]">
                <SteadyText text="Scroll to explore" />
                <span className="w-10 h-10 rounded-full grid place-items-center border border-hairline bg-surface transition-[border-color,background-color,scale] duration-200 group-hover:border-navy-ink/40 group-hover:bg-navy-tint group-hover:scale-105 group-active:scale-95">
                  <ChevronDown className="w-5 h-5" aria-hidden="true" />
                </span>
              </span>
            </span>
          </button>
          </section>

          {/* ---------- Feature tour ---------- */}
          <section id="features" className="scroll-mt-20 border-t border-hairline" aria-labelledby="features-title">
            <Container className="pt-20 lg:pt-24 pb-10 lg:pb-10">
              <SectionHeading
                label="Features"
                title="Everything the barangay hall does, now on your phone"
                text="Here is what you can do with an eKapitan account, and what barangay staff see on the other side."
                id="features-title"
              />
              <div className="mt-6 lg:mt-0">
                <FeatureTour />
              </div>
            </Container>
          </section>

          {/* ---------- For guests ---------- */}
          <section id="guests" className="bg-mist scroll-mt-20" aria-labelledby="guests-title">
            <Container className="py-20 lg:py-24">
              <SectionHeading
                label="No account needed"
                title="Not a resident? You can still get things done"
                text="Visitors, workers and anyone in the barangay can use these right away, without signing up."
                id="guests-title"
              />
              {/* Phones: two labelled groups of rows (settings-style), so six options scan as "do" and "learn" */}
              <div className="sm:hidden mt-8 grid gap-6">
                {GUEST_GROUPS.map((group, gi) => (
                  <Reveal key={group.label} delay={gi * 80} y={14} className="min-w-0">
                    <p className="px-1 mb-2 text-caption font-semibold uppercase tracking-[0.1em] text-muted">{t(group.label)}</p>
                    <ul className="bg-surface border border-hairline rounded-card overflow-hidden divide-y divide-hairline shadow-[0_1px_2px_rgb(18_48_79/0.04)]">
                      {GUEST_ACTIONS.filter(g => group.tabs.includes(g.tab)).map(g => {
                        const Icon = g.icon;
                        return (
                          <li key={g.title}>
                            <button
                              type="button"
                              onClick={() => go('guest', g.tab)}
                              disabled={!!busy}
                              className="w-full min-h-[64px] px-4 flex items-center gap-3.5 text-left cursor-pointer active:bg-mist transition-colors duration-100"
                            >
                              <span aria-hidden="true" className="w-10 h-10 shrink-0 rounded-[11px] grid place-items-center bg-navy text-white">
                                <Icon className="w-[18px] h-[18px]" strokeWidth={1.9} />
                              </span>
                              <span className="min-w-0 flex-1">
                                <b className="block text-[0.9375rem] leading-tight font-semibold text-navy-ink">{t(g.title)}</b>
                                <span className="block mt-1 text-caption text-muted truncate">{t(g.text)}</span>
                              </span>
                              <ChevronRight className="w-4 h-4 shrink-0 text-muted/70" aria-hidden="true" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </Reveal>
                ))}
              </div>
              {/* Tablets up: tiles with a short line each */}
              <ul className="hidden sm:grid mt-10 grid-cols-2 md:grid-cols-3 gap-3 lg:gap-4">
                {GUEST_ACTIONS.map((g, i) => {
                  const Icon = g.icon;
                  return (
                    <Reveal as="li" key={g.title} delay={[0, 50, 90, 120, 140, 150][i]} y={14}>
                      <button
                        type="button"
                        onClick={() => go('guest', g.tab)}
                        disabled={!!busy}
                        className="group relative w-full h-full text-left bg-surface border border-hairline rounded-card p-4 sm:p-6 flex flex-col gap-3 sm:gap-4 cursor-pointer
                          transition-[translate,box-shadow,border-color,scale] duration-200 ease-out-strong
                          hover:-translate-y-0.5 hover:shadow-float hover:border-navy-ink/25 active:scale-[0.98]"
                      >
                        <span
                          aria-hidden="true"
                          className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-tile grid place-items-center bg-navy-tint text-navy-ink transition-[background-color,color,rotate] duration-200 ease-out-strong
                            group-hover:bg-navy group-hover:text-white group-hover:-rotate-3"
                        >
                          <Icon className="w-5 h-5" strokeWidth={1.8} />
                        </span>
                        <ArrowRight
                          aria-hidden="true"
                          className="absolute top-4 right-4 sm:top-6 sm:right-6 w-4 h-4 text-muted transition-[translate,color] duration-150 ease-out-strong group-hover:translate-x-0.5 group-hover:text-navy-ink"
                        />
                        <span className="min-w-0">
                          <b className="block text-[1.0625rem] sm:text-h3 leading-snug font-semibold text-navy-ink">{t(g.title)}</b>
                          <span className="hidden sm:block text-meta text-muted mt-1">{t(g.text)}</span>
                        </span>
                      </button>
                    </Reveal>
                  );
                })}
              </ul>
            </Container>
          </section>

          {/* ---------- Built for everyone ---------- */}
          <section aria-labelledby="built-title">
            <Container className="py-20 lg:py-24 grid lg:grid-cols-[1fr_1.5fr] gap-8 sm:gap-10 lg:gap-16 items-start">
              <div className="lg:sticky lg:top-28">
                <SectionHeading
                  label="Built for everyone"
                  title="Simple enough for every resident, careful with every record"
                  text="Made for residents of every age and every phone, and for the staff who look after their records."
                  id="built-title"
                />
              </div>
              {/* Phones: a two-up grid of icon + name (the names say enough). Tablets up: rows with a line each. */}
              <ul className="grid grid-cols-2 sm:gap-x-10 sm:border-t sm:border-hairline max-sm:gap-px max-sm:bg-hairline max-sm:border max-sm:border-hairline max-sm:rounded-card max-sm:overflow-hidden">
                {BUILT_FOR.map((b, i) => {
                  const Icon = b.icon;
                  return (
                    <Reveal
                      as="li"
                      key={b.title}
                      delay={(i % 2) * 70}
                      y={12}
                      className="bg-surface flex flex-col sm:flex-row gap-3 sm:gap-4 max-sm:items-center max-sm:text-center max-sm:px-3 max-sm:py-6 sm:py-5 sm:border-b sm:border-hairline"
                    >
                      <span className="w-11 h-11 sm:w-9 sm:h-9 shrink-0 rounded-full sm:rounded-lg grid place-items-center bg-navy-tint text-navy-ink">
                        <Icon className="w-[18px] h-[18px]" strokeWidth={1.8} aria-hidden="true" />
                      </span>
                      <span>
                        <b className="block text-[0.9375rem] sm:text-[1.0625rem] leading-snug font-semibold text-navy-ink">{t(b.title)}</b>
                        <span className="hidden sm:block text-meta text-muted mt-1">{t(b.text)}</span>
                      </span>
                    </Reveal>
                  );
                })}
              </ul>
            </Container>
          </section>

          {/* ---------- How it works ---------- */}
          <section id="how-it-works" className="bg-mist scroll-mt-20" aria-labelledby="steps-title">
            <Container className="py-20 lg:py-24">
              <SectionHeading label="How it works" title="Three steps, no long lines" id="steps-title" />
              {/* Phones: a compact vertical timeline (number left, words right, a line joining them).
                  Tablets up: three columns with a connector between the numbers. */}
              <ol className="mt-7 sm:mt-10 grid md:grid-cols-3 gap-0 md:gap-8 max-md:bg-surface max-md:border max-md:border-hairline max-md:rounded-card max-md:p-5">
                {STEPS.map((s, i) => (
                  <Reveal
                    as="li"
                    key={s.title}
                    delay={i * 140}
                    y={16}
                    className="relative group/step grid grid-cols-[2.25rem_1fr] gap-x-3.5 md:block pb-6 last:pb-0 md:pb-0"
                  >
                    {i < STEPS.length - 1 && (
                      <span aria-hidden="true" className="md:hidden absolute left-[1.125rem] top-10 bottom-1 w-px -translate-x-1/2 bg-navy/20" />
                    )}
                    <div className="flex items-center md:mb-5 row-span-2">
                      {/* The number fills navy as the step arrives */}
                      <span
                        aria-hidden="true"
                        className="w-9 h-9 md:w-11 md:h-11 shrink-0 rounded-full grid place-items-center text-meta md:text-base border-2 border-navy-ink text-navy-ink bg-surface font-display font-semibold
                          transition-colors duration-200 ease-out-strong group-data-[shown=true]/step:bg-navy group-data-[shown=true]/step:text-white"
                        style={{ transitionDelay: `${i * 140 + 200}ms` }}
                      >
                        {i + 1}
                      </span>
                      {/* Connector draws toward the next step; it un-draws when you scroll back past it */}
                      {i < STEPS.length - 1 && <span aria-hidden="true" className="hidden md:block flex-1 h-px ml-4 bg-navy/25 reveal-draw" />}
                    </div>
                    <h3 className="pt-1.5 md:pt-0 text-[1rem] md:text-h3 font-semibold text-navy-ink">{t(s.title)}</h3>
                    <p className="col-start-2 text-meta text-muted mt-1 md:mt-2 max-w-[20rem]">{t(s.text)}</p>
                  </Reveal>
                ))}
              </ol>
            </Container>
          </section>

          {/* ---------- FAQ ---------- */}
          <section id="faq" className="scroll-mt-20" aria-labelledby="faq-title">
            <Container className="py-20 lg:py-24">
              <SectionHeading label="Questions" title="Good to know before you start" id="faq-title" center />
              <div className="mt-10 max-w-[48rem] mx-auto border-t border-hairline">
                {FAQS.map((f, i) => (
                  <Reveal key={f.q} delay={i * 50} y={10}>
                    <FaqItem q={t(f.q)} a={t(f.a)} />
                  </Reveal>
                ))}
              </div>
            </Container>
          </section>

          {/* ---------- Contact the hall ----------
              Phones: two settings-style groups (at the hall / online). Tablets up: heading beside a 2×2 grid,
              the hours as quiet tiles and the online ways in as buttons, like the guest tiles. The call row
              appears only once the hall's number is set in config/barangay.ts. */}
          <section id="contact" className="bg-mist scroll-mt-20" aria-labelledby="contact-title">
            <Container className="py-20 lg:py-24 grid lg:grid-cols-[1fr_1.5fr] gap-8 sm:gap-10 lg:gap-16 items-start">
              <SectionHeading
                label="Get in touch"
                title="Talk to a person at the hall"
                text="Staff help in person on weekdays. For quick questions, Ask Kap answers any time."
                id="contact-title"
              />
              {/* Phones */}
              <div className="sm:hidden grid gap-6">
                <Reveal y={14} className="min-w-0">
                  <p className="px-1 mb-2 text-caption font-semibold uppercase tracking-[0.1em] text-muted">{t('At the hall')}</p>
                  <ul className="bg-surface border border-hairline rounded-card overflow-hidden divide-y divide-hairline shadow-[0_1px_2px_rgb(18_48_79/0.04)]">
                    {HALL_INFO.map(h => {
                      const Icon = h.icon;
                      return (
                        <li key={h.title} className="min-h-[64px] px-4 py-3 flex items-center gap-3.5">
                          <span aria-hidden="true" className="w-10 h-10 shrink-0 rounded-[11px] grid place-items-center bg-navy-tint text-navy-ink">
                            <Icon className="w-[18px] h-[18px]" strokeWidth={1.9} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <b className="block text-[0.9375rem] leading-tight font-semibold text-navy-ink">{t(h.title)}</b>
                            <span className="block mt-1 text-caption text-muted">{t(h.text)}</span>
                          </span>
                        </li>
                      );
                    })}
                    {HALL_PHONE && (
                      <li>
                        <a href={telHref(HALL_PHONE)} className="w-full min-h-[64px] px-4 flex items-center gap-3.5 active:bg-mist transition-colors duration-100">
                          <span aria-hidden="true" className="w-10 h-10 shrink-0 rounded-[11px] grid place-items-center bg-navy text-white">
                            <Phone className="w-[18px] h-[18px]" strokeWidth={1.9} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <b className="block text-[0.9375rem] leading-tight font-semibold text-navy-ink">{t('Call the hall')}</b>
                            <span className="block mt-1 text-caption text-muted">{HALL_PHONE}</span>
                          </span>
                          <ChevronRight className="w-4 h-4 shrink-0 text-muted/70" aria-hidden="true" />
                        </a>
                      </li>
                    )}
                  </ul>
                </Reveal>
                <Reveal delay={80} y={14} className="min-w-0">
                  <p className="px-1 mb-2 text-caption font-semibold uppercase tracking-[0.1em] text-muted">{t('Online, any time')}</p>
                  <ul className="bg-surface border border-hairline rounded-card overflow-hidden divide-y divide-hairline shadow-[0_1px_2px_rgb(18_48_79/0.04)]">
                    {HALL_LINKS.map(h => {
                      const Icon = h.icon;
                      return (
                        <li key={h.title}>
                          <button
                            type="button"
                            onClick={() => go('guest', h.tab)}
                            disabled={!!busy}
                            className="w-full min-h-[64px] px-4 flex items-center gap-3.5 text-left cursor-pointer active:bg-mist transition-colors duration-100"
                          >
                            <span aria-hidden="true" className="w-10 h-10 shrink-0 rounded-[11px] grid place-items-center bg-navy text-white">
                              <Icon className="w-[18px] h-[18px]" strokeWidth={1.9} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <b className="block text-[0.9375rem] leading-tight font-semibold text-navy-ink">{t(h.title)}</b>
                              <span className="block mt-1 text-caption text-muted truncate">{t(h.text)}</span>
                            </span>
                            <ChevronRight className="w-4 h-4 shrink-0 text-muted/70" aria-hidden="true" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </Reveal>
              </div>
              {/* Tablets up */}
              <ul className="hidden sm:grid grid-cols-2 gap-3 lg:gap-4">
                {HALL_INFO.map((h, i) => {
                  const Icon = h.icon;
                  return (
                    <Reveal as="li" key={h.title} delay={i * 50} y={14} className="bg-surface border border-hairline rounded-card p-6 flex flex-col gap-4">
                      <span aria-hidden="true" className="w-12 h-12 shrink-0 rounded-tile grid place-items-center bg-navy-tint text-navy-ink">
                        <Icon className="w-5 h-5" strokeWidth={1.8} />
                      </span>
                      <span className="min-w-0">
                        <b className="block text-h3 leading-snug font-semibold text-navy-ink">{t(h.title)}</b>
                        <span className="block text-meta text-muted mt-1">{t(h.text)}</span>
                      </span>
                    </Reveal>
                  );
                })}
                {HALL_LINKS.map((h, i) => {
                  const Icon = h.icon;
                  return (
                    <Reveal as="li" key={h.title} delay={100 + i * 40} y={14}>
                      <button
                        type="button"
                        onClick={() => go('guest', h.tab)}
                        disabled={!!busy}
                        className="group relative w-full h-full text-left bg-surface border border-hairline rounded-card p-6 flex flex-col gap-4 cursor-pointer
                          transition-[translate,box-shadow,border-color,scale] duration-200 ease-out-strong
                          hover:-translate-y-0.5 hover:shadow-float hover:border-navy-ink/25 active:scale-[0.98]"
                      >
                        <span
                          aria-hidden="true"
                          className="w-12 h-12 shrink-0 rounded-tile grid place-items-center bg-navy text-white transition-[rotate] duration-200 ease-out-strong group-hover:-rotate-3"
                        >
                          <Icon className="w-5 h-5" strokeWidth={1.8} />
                        </span>
                        <ArrowRight
                          aria-hidden="true"
                          className="absolute top-6 right-6 w-4 h-4 text-muted transition-[translate,color] duration-150 ease-out-strong group-hover:translate-x-0.5 group-hover:text-navy-ink"
                        />
                        <span className="min-w-0">
                          <b className="block text-h3 leading-snug font-semibold text-navy-ink">{t(h.title)}</b>
                          <span className="block text-meta text-muted mt-1">{t(h.text)}</span>
                        </span>
                      </button>
                    </Reveal>
                  );
                })}
                {HALL_PHONE && (
                  <Reveal as="li" y={14} className="col-span-2">
                    <a
                      href={telHref(HALL_PHONE)}
                      className="w-full min-h-11 bg-surface border border-hairline rounded-card px-6 py-4 flex items-center gap-4 hover:border-navy-ink/25 transition-colors"
                    >
                      <Phone className="w-5 h-5 text-navy-ink" strokeWidth={1.8} aria-hidden="true" />
                      <b className="font-semibold text-navy-ink">{t('Call the hall')}</b>
                      <span className="text-muted">{HALL_PHONE}</span>
                    </a>
                  </Reveal>
                )}
              </ul>
            </Container>
          </section>

          {/* ---------- Closing call to action ---------- */}
          <Container className="py-16 lg:py-24">
            {/* bg-navy-panel: navy in light; in dark a deep, quiet blue instead of the bright navy,
                with the bright navy kept for the main button only. */}
            <Reveal
              y={28}
              className="bg-navy-panel border border-navy-panel-line text-white rounded-banner px-5 py-10 sm:px-12 sm:py-14 text-center"
            >
              <h2 className="text-[1.5rem] sm:text-[2rem] leading-tight font-semibold text-white tracking-[-0.01em]">{t(TAGLINE)}</h2>
              <p className="text-on-navy mt-3 max-w-[32rem] mx-auto text-meta sm:text-base">
                {t('Signing up takes about five minutes. Once staff verify your account, you can send your first request.')}
              </p>
              <div className="mt-7 sm:mt-8 flex flex-wrap justify-center gap-2.5 sm:gap-3">
                <Button
                  variant="inverse"
                  className={`${PHONE_BTN} dark:bg-navy dark:border-navy dark:text-white dark:hover:bg-navy-deep dark:hover:border-navy-deep`}
                  onClick={() => setAuth('register')}
                >
                  <SteadyText text="Sign up" />
                </Button>
                <Button variant="inverse-outline" className={PHONE_BTN} onClick={() => go('guest')} disabled={!!busy}>
                  {guestButtonLabel}
                </Button>
              </div>
            </Reveal>
          </Container>
        </main>

        {/* ---------- Footer ----------
            Phones: one centred column — brand, page links in a single wrapped row, then a quiet legal line.
            Tablets up: brand, page links and guest links in columns, legal and Back to top along the bottom. */}
        <footer className="border-t border-hairline">
          {/* Phones */}
          <div className="sm:hidden px-5 pt-12 pb-32 text-center">
            <Reveal y={12}>
              <div className="inline-flex items-center gap-2.5">
                <LogoMark size={30} />
                <span className="font-display text-lg font-bold text-navy-ink">eKapitan</span>
              </div>
              <p className="mt-2 text-meta text-muted">{t(TAGLINE)}</p>
            </Reveal>
            <div className="mt-8 empty:hidden">
              <InstallApp variant="card" />
            </div>
            <Reveal delay={80} y={10}>
              <nav aria-label={t('On this page')} className="mt-8 flex flex-wrap justify-center gap-x-5 gap-y-1">
                {NAV.map(([label, id]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => scrollToId(id)}
                    className="min-h-11 text-meta font-semibold text-navy-ink cursor-pointer active:opacity-60 transition-opacity"
                  >
                    {t(label)}
                  </button>
                ))}
              </nav>
            </Reveal>
            <div className="mt-8 pt-6 border-t border-hairline">
              {/* Short labels on phones; the sheet that opens shows each document's full title */}
              <nav aria-label={t('Legal')} className="flex items-center justify-center text-caption text-muted">
                {(['privacy_policy', 'terms', 'privacy_notice'] as LegalDocId[]).map((id, i) => (
                  <React.Fragment key={id}>
                    {i > 0 && <span aria-hidden="true" className="px-2 text-hairline">•</span>}
                    <button
                      type="button"
                      onClick={() => setLegal(id)}
                      aria-label={t(LEGAL_DOCS[id].title)}
                      className="min-h-11 px-1 font-semibold cursor-pointer active:text-navy-ink transition-colors"
                    >
                      {t(LEGAL_SHORT[id])}
                    </button>
                  </React.Fragment>
                ))}
              </nav>
              <p className="mt-1 text-caption text-muted">
                © {new Date().getFullYear()} eKapitan ·{' '}
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="inline-flex items-center gap-1 min-h-11 font-semibold text-navy-ink cursor-pointer"
                >
                  {t('Back to top')} <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </p>
            </div>
          </div>

          {/* Tablets and up */}
          <Container className="hidden sm:grid py-12 gap-x-6 gap-y-10 grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
            <Reveal y={12} className="col-span-2 lg:col-span-1 max-w-[22rem]">
              <div className="flex items-center gap-2.5">
                <LogoMark size={32} />
                <span className="font-display text-lg font-bold text-navy-ink">eKapitan</span>
              </div>
              <p className="mt-4 font-semibold text-navy-ink">{t(TAGLINE)}</p>
              <p className="mt-1 text-meta text-muted">
                {t('Request documents, report concerns and book barangay facilities online, then pick everything up at the hall.')}
              </p>
              <InstallApp variant="link" />
            </Reveal>
            <Reveal delay={110} y={12}>
              <nav aria-labelledby="footer-page">
                <h2 id="footer-page" className="text-caption font-semibold uppercase tracking-[0.1em] text-navy-ink font-sans">
                  {t('On this page')}
                </h2>
                <ul className="mt-3 grid">
                  {NAV.map(([label, id]) => (
                    <FooterLink key={id} onClick={() => scrollToId(id)}>
                      {t(label)}
                    </FooterLink>
                  ))}
                </ul>
              </nav>
            </Reveal>
            <Reveal delay={150} y={12}>
              <nav aria-labelledby="footer-guest">
                <h2 id="footer-guest" className="text-caption font-semibold uppercase tracking-[0.1em] text-navy-ink font-sans">
                  {t('For guests')}
                </h2>
                <ul className="mt-3 grid">
                  {GUEST_ACTIONS.slice(0, 4).map(g => (
                    <FooterLink key={g.tab} onClick={() => go('guest', g.tab)} disabled={!!busy}>
                      {t(g.title)}
                    </FooterLink>
                  ))}
                </ul>
              </nav>
            </Reveal>
          </Container>
          <div className="hidden sm:block border-t border-hairline">
            <Container className="py-5 flex flex-wrap items-center gap-x-5 gap-y-1">
              <p className="text-caption text-muted">
                © {new Date().getFullYear()} eKapitan. <SteadyText text="Barangay services for the community." align="start" />
              </p>
              <nav aria-label={t('Legal')} className="flex flex-wrap gap-x-4">
                {(['privacy_policy', 'terms', 'privacy_notice'] as LegalDocId[]).map(id => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setLegal(id)}
                    className="min-h-11 text-caption font-semibold text-muted hover:text-navy-ink underline-offset-4 hover:underline cursor-pointer transition-colors"
                  >
                    <SteadyText text={LEGAL_DOCS[id].title} align="start" />
                  </button>
                ))}
              </nav>
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="group ml-auto inline-flex items-center gap-1.5 min-h-11 text-caption font-semibold text-muted hover:text-navy-ink cursor-pointer transition-colors"
              >
                <ArrowUp className="w-4 h-4 transition-transform duration-150 ease-out-strong group-hover:-translate-y-0.5" aria-hidden="true" /> <SteadyText text="Back to top" align="end" />
              </button>
            </Container>
          </div>
        </footer>
      </div>

      <AuthDialog screen={auth} onScreenChange={setAuth} onClose={closeAuth} onEnter={go} busy={busy} />
      <LegalSheet id={legal} onClose={() => setLegal(null)} />
    </>
  );
};
