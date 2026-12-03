import React, { useEffect, useId, useRef, useState } from 'react';
import { isMobile } from '../../lib/phone';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls, useReducedMotion, type PanInfo } from 'motion/react';
import { ArrowLeft, Bell, Check, CheckCircle2, CircleAlert, ClipboardList, FileCheck2, ShieldCheck, X } from 'lucide-react';
import { useBackToClose } from '../../lib/backStack';
import { Button, Expand, Field, Input, LogoMark, PasswordInput, useInstantErrors } from '../ui';
import { TAGLINE } from '../../config/brand';
import type { AuthScreen } from '../public/publicNav';
import { LegalSheet } from '../legal/LegalSheet';
import { useBarangay } from '../../context/BarangayContext';
import type { LegalDocId } from '../legal/legalDocs';
import { useT } from '../../i18n';

export type Role = 'citizen' | 'admin' | 'superadmin' | 'guest';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
const EASE_DRAWER: [number, number, number, number] = [0.32, 0.72, 0, 1];
const EASE_IN: [number, number, number, number] = [0.4, 0, 1, 1];

const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

const ErrorSummary: React.FC<{ show: boolean }> = ({ show }) => {
  const t = useT();
  return (
  <Expand show={show}>
    <p role="alert" className="mt-5 flex items-center gap-2 rounded-control bg-danger-bg text-danger-fg text-meta font-semibold px-4 py-3">
      {show && (
        <>
          <CircleAlert className="w-4 h-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
          {t('Check the highlighted fields.')}
        </>
      )}
    </p>
  </Expand>
  );
};

const TextButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className = '', ...rest }) => (
  <button
    type="button"
    className={`font-semibold text-navy-ink hover:underline underline-offset-4 cursor-pointer min-h-11 disabled:text-muted ${className}`}
    {...rest}
  />
);

/* ---------- Form helpers ---------- */

/** Capitalize the first letter of every word as it's typed ("juan dela cruz" → "Juan Dela Cruz"). */
const capitalizeWords = (v: string) => v.replace(/(^|[\s-])(\p{L})/gu, (_, sep: string, c: string) => sep + c.toUpperCase());

/** Digits only, shown as 09XX XXX XXXX. +63 / 63 / a leading 9 become 09. */
const formatMobile = (v: string) => {
  let d = v.replace(/\D/g, '');
  if (d.startsWith('63')) d = '0' + d.slice(2);
  else if (d.startsWith('9')) d = '0' + d;
  d = d.slice(0, 11);
  return [d.slice(0, 4), d.slice(4, 7), d.slice(7)].filter(Boolean).join(' ');
};

const PW_RULES: { id: string; label: string; test: (p: string) => boolean }[] = [
  { id: 'len', label: '8+ characters', test: p => p.length >= 8 },
  { id: 'upper', label: 'Uppercase letter', test: p => /[A-Z]/.test(p) },
  { id: 'lower', label: 'Lowercase letter', test: p => /[a-z]/.test(p) },
  { id: 'num', label: 'Number', test: p => /\d/.test(p) },
  { id: 'special', label: 'Special character', test: p => /[^A-Za-z0-9]/.test(p) },
];
const passwordOk = (p: string) => PW_RULES.every(r => r.test(p));

/** Live password checklist: a five-part strength bar and each rule ticking off as it's met. */
const PasswordRules: React.FC<{ value: string }> = ({ value }) => {
  const t = useT();
  const met = PW_RULES.filter(r => r.test(value)).length;
  const strength = met === PW_RULES.length ? 'Strong' : met >= 3 ? 'Almost there' : 'Weak';
  return (
    // Appears once something is typed, and folds away again if the field is cleared
    <Expand show={value.length > 0}>
    <div className="mt-2.5 rounded-control bg-mist px-3.5 py-3">
      <div className="flex items-center gap-3">
        <span className="flex-1 grid grid-cols-5 gap-1" aria-hidden="true">
          {PW_RULES.map((r, i) => (
            <span
              key={r.id}
              className={`h-1 rounded-full transition-colors duration-200 ${i < met ? (met === PW_RULES.length ? 'bg-success-fg' : 'bg-navy') : 'bg-hairline'}`}
            />
          ))}
        </span>
        <span className="shrink-0 text-label font-semibold text-muted" aria-live="polite">
          {value ? t(strength) : t('Strength')}
        </span>
      </div>
      <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5">
        {PW_RULES.map(r => {
          const ok = r.test(value);
          return (
            <li key={r.id} className={`flex items-center gap-2 text-label transition-colors duration-200 ${ok ? 'text-navy-ink' : 'text-muted'}`}>
              <span
                aria-hidden="true"
                className={`w-4 h-4 shrink-0 rounded-full grid place-items-center transition-colors duration-200 ${ok ? 'bg-navy text-white' : 'border border-muted/40'}`}
              >
                {ok && <Check className="w-2.5 h-2.5" strokeWidth={3.5} />}
              </span>
              {t(r.label)}
              <span className="sr-only">{ok ? t(', done') : t(', needed')}</span>
            </li>
          );
        })}
      </ul>
    </div>
    </Expand>
  );
};

/** Compact navy checkbox that matches the landing page (the app's default checkbox is larger and green). */
const AuthCheck: React.FC<{ checked: boolean; onChange: (v: boolean) => void; error?: string; className?: string; children: React.ReactNode }> = ({
  checked,
  onChange,
  error,
  className = '',
  children,
}) => {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="group inline-flex items-start gap-2.5 min-h-11 py-2.5 cursor-pointer select-none text-meta text-ink">
        <input
          id={id}
          type="checkbox"
          className="peer sr-only"
          checked={checked}
          onChange={e => onChange(e.target.checked)}
          aria-invalid={error ? true : undefined}
        />
        <span
          aria-hidden="true"
          className={`mt-px w-[18px] h-[18px] shrink-0 rounded-[5px] grid place-items-center border transition-[background-color,border-color] duration-150
            peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-navy
            ${checked ? 'bg-navy border-navy text-white' : error ? 'bg-surface border-danger-fg' : 'bg-surface border-muted/50 group-hover:border-navy-ink'}`}
        >
          <Check className={`w-3 h-3 transition-[opacity,scale] duration-150 ${checked ? 'opacity-100 scale-100' : 'opacity-0 scale-50'}`} strokeWidth={3.5} />
        </span>
        <span className="leading-snug">{children}</span>
      </label>
      {error && <p className="-mt-1 ml-7 text-meta text-danger-fg">{error}</p>}
    </div>
  );
};

/** The two sign-up steps, named for what's on each. */
const REG_STEPS = ['Your details', 'Your account'];

/** Phones get a bottom sheet, larger screens a centered dialog. */
const usePhoneLayout = () => {
  const query = '(max-width: 639px)';
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setPhone(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return phone;
};

/* ---------- Brand side (tablets and up) ---------- */

const SIGN_IN_POINTS = [
  { icon: ClipboardList, text: 'See where every request stands' },
  { icon: Bell, text: 'Get a text when something is ready' },
  { icon: FileCheck2, text: 'Keep your documents and bookings in one place' },
];

const SIGN_UP_STEPS = ['Your details', 'Your account', 'Staff verify you'];

const BrandSide: React.FC<{ screen: AuthScreen; step: number }> = ({ screen, step }) => {
  const reduceMotion = useReducedMotion();
  const t = useT();
  return (
  <aside className="hidden md:flex flex-col w-[42%] shrink-0 bg-navy-panel border-r border-navy-panel-line text-white p-9 lg:p-10" aria-hidden="true">
    <div className="flex items-center gap-2.5">
      <LogoMark size={34} tone="white" />
      <span className="font-display text-lg font-bold">eKapitan</span>
    </div>
    <p className="mt-10 font-display text-[1.625rem] leading-[1.15] font-semibold tracking-[-0.01em] text-balance">{TAGLINE}</p>

    <AnimatePresence mode="wait" initial={false}>
    {screen === 'login' ? (
      <motion.ul
        key="login"
        className="mt-8 grid gap-4"
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(8px)' }}
        animate={{ opacity: 1, transform: 'translateY(0px)', transition: { duration: 0.3, ease: EASE_OUT } }}
        exit={{ opacity: 0, transition: { duration: 0.14, ease: EASE_IN } }}
      >
        {SIGN_IN_POINTS.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-3 text-meta text-on-navy">
            <span className="w-9 h-9 shrink-0 rounded-lg grid place-items-center bg-white/10 text-white">
              <Icon className="w-[18px] h-[18px]" strokeWidth={1.8} />
            </span>
            {t(text)}
          </li>
        ))}
      </motion.ul>
    ) : (
      <motion.ol
        key="register"
        className="mt-8 grid gap-1"
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(8px)' }}
        animate={{ opacity: 1, transform: 'translateY(0px)', transition: { duration: 0.3, ease: EASE_OUT } }}
        exit={{ opacity: 0, transition: { duration: 0.14, ease: EASE_IN } }}
      >
        {SIGN_UP_STEPS.map((s, i) => {
          const done = i < step;
          const current = i === step;
          return (
            <li key={s} className="flex items-center gap-3 py-2">
              <span
                className={`w-8 h-8 shrink-0 rounded-full grid place-items-center text-label font-bold transition-colors duration-300
                  ${done ? 'bg-white text-navy-ink' : current ? 'bg-white/15 text-white ring-2 ring-white' : 'bg-white/10 text-white/60'}`}
              >
                {done ? <Check className="w-4 h-4" strokeWidth={3} /> : i + 1}
              </span>
              <span className={`text-meta transition-colors duration-300 ${current ? 'text-white font-semibold' : done ? 'text-on-navy' : 'text-white/60'}`}>
                {t(s)}
              </span>
            </li>
          );
        })}
      </motion.ol>
    )}
    </AnimatePresence>

    <p className="mt-auto pt-10 flex gap-2.5 text-label text-on-navy leading-relaxed">
      <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.8} />
      {t('Your details are used only for your requests, as the Data Privacy Act of 2012 requires.')}
    </p>
  </aside>
  );
};

export interface AuthDialogProps {
  /** Which tab is open; null closes the dialog. */
  screen: AuthScreen | null;
  onScreenChange: (s: AuthScreen) => void;
  onClose: () => void;
  /** Enter the app as a role (prototype sign-in). */
  onEnter: (role: Role) => void;
  busy: Role | null;
}

/**
 * Sign in / Sign up (docs/DESIGN.md). Tablets and desktop: a two-part dialog, navy brand side on
 * the left (what you get, or the sign-up steps with your progress), form on the right. Phones: a
 * bottom sheet with the form only. Sign up is two short steps, so the form never becomes a long
 * scroll. Accounts live in the database (Supabase keys in frontend/.env.local). A copy of the app
 * without the keys can't sign anyone in or up: the forms say so, and only "Continue as guest" works.
 * (While building the app, Account → Developer can look around as a resident or staff member.)
 */
/** Why sign-in can't work on a copy of the app with no database keys. */
const NOT_CONNECTED = 'Sign-in isn’t set up here yet. You can continue as a guest.';

const NotConnected: React.FC = () => {
  const t = useT();
  return (
  <p role="note" className="mt-3 mb-1 flex items-start gap-2 rounded-xl bg-info-bg text-info-fg px-3 py-2.5 text-meta">
    <CircleAlert className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
    {t(NOT_CONNECTED)}
  </p>
  );
};

/** A link inside the consent checkbox's label: opens the document without ticking the box. */
const LegalLink: React.FC<{ onOpen: () => void; children: React.ReactNode }> = ({ onOpen, children }) => (
  <button
    type="button"
    onClick={e => {
      e.preventDefault();
      e.stopPropagation();
      onOpen();
    }}
    className="font-semibold text-navy-ink underline underline-offset-2 hover:no-underline cursor-pointer"
  >
    {children}
  </button>
);

export const AuthDialog: React.FC<AuthDialogProps> = ({ screen: screenProp, onScreenChange, onClose: close, onEnter, busy }) => {
  const phone = usePhoneLayout();
  const reduceMotion = useReducedMotion();
  const t = useT();
  /** Error messages are kept in English (the checks below) and translated where they're shown. */
  const te = (msg?: string) => (msg ? t(msg) : msg);
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const open = screenProp !== null;
  // Keep showing the last screen while the sheet slides out, so its content doesn't blank mid-exit.
  const lastScreen = useRef<AuthScreen>(screenProp ?? 'login');
  if (screenProp) lastScreen.current = screenProp;
  const screen = lastScreen.current;
  const dragControls = useDragControls();
  const canDrag = phone && !reduceMotion;
  /** Pull the sheet down past a third of its height, or flick it, and it closes; otherwise it springs back. */
  const onDragEnd = (_: unknown, info: PanInfo) => {
    const h = panelRef.current?.offsetHeight ?? 600;
    if (info.offset.y > h / 3 || info.velocity.y > 500) requestCloseRef.current();
  };
  /** Direction of the last move (1 forward, -1 back), so content slides the way you went. */
  const [dir, setDir] = useState(1);
  const { usingSupabase, signIn, signUp, sendResetLink, passwordRecovery, setNewPassword, cancelPasswordRecovery } = useBarangay();
  /** Waiting for the server (real accounts only). */
  const [pending, setPending] = useState(false);
  const onClose = React.useCallback(() => {
    if (passwordRecovery) {
      cancelPasswordRecovery();
      setLoginMode('login');
    }
    close();
  }, [passwordRecovery, cancelPasswordRecovery, close]);

  /* ---------- Sign in ---------- */
  /** forgot → sent; the link in the email brings them back to newpw. */
  const [loginMode, setLoginMode] = useState<'login' | 'forgot' | 'sent' | 'newpw'>('login');
  useEffect(() => {
    if (passwordRecovery && screenProp === 'login') setLoginMode('newpw');
  }, [passwordRecovery, screenProp]);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [newPassword, setNewPasswordValue] = useState('');
  const [loginErrors, setLoginErrors] = useState<Partial<Record<'identifier' | 'password' | 'newPassword', string>>>({});

  /* ---------- Sign up ---------- */
  const [regStep, setRegStep] = useState<1 | 2>(1);
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regErrors, setRegErrors] = useState<Partial<Record<'name' | 'email' | 'mobile' | 'address' | 'password' | 'agree', string>>>({});
  const [regAgree, setRegAgree] = useState(false);

  /** The checks each form runs, also used while typing (instant errors). */
  const loginCheck = (): typeof loginErrors => {
    const errs: typeof loginErrors = {};
    if (loginMode === 'login') {
      if (!identifier.trim()) errs.identifier = 'Enter your email.';
      else if (!isEmail(identifier)) errs.identifier = 'Enter a valid email.';
      if (!password) errs.password = 'Enter your password.';
    } else if (loginMode === 'forgot') {
      if (!isEmail(identifier)) errs.identifier = 'Enter a valid email.';
    } else if (loginMode === 'newpw') {
      if (!passwordOk(newPassword)) errs.newPassword = 'Meet all the rules below.';
    }
    return errs;
  };
  const regCheck = (): typeof regErrors => {
    const errs: typeof regErrors = {};
    if (regStep === 1) {
      if (regName.trim().split(/\s+/).length < 2) errs.name = 'Enter your first and last name.';
      if (regAddress.trim().length < 5) errs.address = 'Enter your street address.';
      if (regMobile.trim() && !isMobile(regMobile)) errs.mobile = 'Use 09XX XXX XXXX.';
      return errs;
    }
    if (!isEmail(regEmail)) errs.email = 'Enter a valid email.';
    if (!passwordOk(regPassword)) errs.password = 'Meet all the rules below.';
    if (!regAgree) errs.agree = 'Agree to continue.';
    return errs;
  };
  useInstantErrors({ identifier, password, newPassword }, loginCheck, setLoginErrors);
  useInstantErrors(
    { name: regName, email: regEmail, mobile: regMobile, address: regAddress, password: regPassword, agree: regAgree },
    regCheck,
    setRegErrors,
  );
  // A legal document read on top of the form; Escape closes it first, not the whole dialog.
  const [legal, setLegal] = useState<LegalDocId | null>(null);
  const legalOpen = useRef(false);
  legalOpen.current = !!legal;
  const [registered, setRegistered] = useState<string | null>(null);
  /** Supabase "Confirm email" is on: they must open the link in their inbox before signing in. */
  const [needsEmailConfirm, setNeedsEmailConfirm] = useState(false);

  // Closing with something typed asks first; nothing typed (or a finished sign-up) closes straight away.
  const [confirmClose, setConfirmClose] = useState(false);
  // Discard sends the modal down with the sheet; Keep editing just lets it settle away in place.
  const [discarding, setDiscarding] = useState(false);
  const hasInput =
    !registered &&
    loginMode !== 'sent' &&
    [identifier, password, newPassword, regName, regEmail, regMobile, regAddress, regPassword].some(v => v.trim() !== '');
  const requestClose = () => (hasInput ? setConfirmClose(true) : onClose());
  const requestCloseRef = useRef(requestClose);
  requestCloseRef.current = requestClose;
  const confirmOpen = useRef(false);
  confirmOpen.current = confirmClose;

  useBackToClose(open, () => requestCloseRef.current());
  // While open: lock page scroll, close on Escape, and give focus back to the trigger afterwards.
  useEffect(() => {
    if (!open) return;
    const trigger = document.activeElement as HTMLElement | null;
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || legalOpen.current) return;
      if (confirmOpen.current) setConfirmClose(false);
      else requestCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    // Focus the panel, not the first field: on phones that would pop the keyboard over the sheet.
    requestAnimationFrame(() => panelRef.current?.focus({ preventScroll: true }));
    return () => {
      html.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
      trigger?.focus?.({ preventScroll: true });
    };
  }, [open]);

  // Switching tabs starts that tab fresh: clear errors and leave password recovery.
  const switchTo = (s: AuthScreen) => {
    if (s === screen) return;
    setDir(s === 'register' ? 1 : -1);
    setLoginErrors({});
    setRegErrors({});
    setLoginMode('login');
    onScreenChange(s);
  };

  const setMode = (m: typeof loginMode, d: number) => {
    setDir(d);
    setLoginErrors({});
    setLoginMode(m);
  };

  const submitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = loginCheck();
    setLoginErrors(errs);
    if (Object.keys(errs).length) return;

    if (!usingSupabase) return setLoginErrors({ identifier: NOT_CONNECTED });
    // On success the app opens by itself (BarangayContext follows the sign-in).
    setPending(true);
    const error = await signIn(identifier, password, remember);
    setPending(false);
    if (error) setLoginErrors({ password: error });
  };

  const submitForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loginMode === 'forgot') {
      if (!isEmail(identifier)) {
        setLoginErrors({ identifier: 'Enter a valid email.' });
        return;
      }
      if (!usingSupabase) return setLoginErrors({ identifier: NOT_CONNECTED });
      setPending(true);
      const error = await sendResetLink(identifier);
      setPending(false);
      if (error) return setLoginErrors({ identifier: error });
      setMode('sent', 1);
      return;
    }
    if (loginMode === 'sent') return setMode('login', -1);
    if (!passwordOk(newPassword)) {
      setLoginErrors({ newPassword: 'Meet all the rules below.' });
      return;
    }
    setPending(true);
    const error = await setNewPassword(newPassword);
    setPending(false);
    if (error) setLoginErrors({ newPassword: error });
  };

  const [resent, setResent] = useState(false);
  const resend = async () => {
    if (!usingSupabase) return;
    setPending(true);
    const error = await sendResetLink(identifier);
    setPending(false);
    setResent(!error);
    setLoginErrors(error ? { identifier: error } : {});
  };

  /** Step 1: your details. Step 2: email, password and consent. Each step checks only its own fields. */
  const submitRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = regCheck();
    if (regStep === 1) {
      setRegErrors(errs);
      if (Object.keys(errs).length) return;
      setDir(1);
      setRegStep(2);
      return;
    }
    setRegErrors(errs);
    if (Object.keys(errs).length) return;
    if (!usingSupabase) return setRegErrors({ password: NOT_CONNECTED });
    setPending(true);
    const res = await signUp({ name: regName, email: regEmail, mobile: regMobile, address: regAddress, password: regPassword, idFile: null });
    setPending(false);
    if (res.error) {
      if (res.field === 'email') setRegErrors({ email: res.error });
      else setRegErrors({ password: res.error });
      return;
    }
    setNeedsEmailConfirm(!!res.needsEmailConfirm);
    setDir(1);
    setRegistered(regName.trim().split(/\s+/)[0]);
  };

  const clearRegistration = () => {
    setRegistered(null);
    setNeedsEmailConfirm(false);
    setRegStep(1);
    setRegName('');
    setRegEmail('');
    setRegMobile('');
    setRegAddress('');
    setRegPassword('');
    setRegAgree(false);
    setRegErrors({});
  };
  const resetRegistration = () => {
    clearRegistration();
    switchTo('login');
  };
  /** Everything back to a fresh form. Runs once the sheet has finished closing, so nothing flickers. */
  const resetAll = () => {
    clearRegistration();
    setIdentifier('');
    setPassword('');
    setNewPasswordValue('');
    setRemember(false);
    setLoginErrors({});
    setLoginMode('login');
    setResent(false);
    setDir(1);
    setConfirmClose(false);
  };

  const showTabs = !(screen === 'login' && loginMode !== 'login') && !(screen === 'register' && registered);
  const title =
    screen === 'register'
      ? registered
        ? t('Thank you, {name}', { name: registered })
        : t('Join eKapitan')
      : loginMode === 'login'
        ? t('Welcome back')
        : loginMode === 'newpw'
          ? t('Choose a new password')
          : loginMode === 'sent'
            ? t('Check your email')
            : t('Reset your password');
  const subtitle =
    screen === 'register'
      ? registered
        ? t('Your registration is in.')
        : t('Register as a resident to access barangay services online.')
      : loginMode === 'login'
        ? t('Sign in to request and track your services.')
        : loginMode === 'forgot'
          ? t('We’ll email you a reset link.')
          : loginMode === 'sent'
            ? t('If {email} has an account, a reset link is on its way.', { email: identifier })
            : t('Use a password you haven’t used before.');

  // Brand side progress: 0, 1 while filling in, 2 once sent (staff verification is next).
  const brandStep = registered ? 2 : regStep - 1;

  // Motion: phones slide the sheet up (drawer curve), larger screens rise 16px while scaling from 0.96.
  const panelMotion = reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : phone
      ? {
          initial: { y: '100%' },
          animate: { y: 0, transition: { duration: 0.42, ease: EASE_DRAWER } },
          exit: { y: '100%', transition: { duration: 0.26, ease: EASE_DRAWER } },
        }
      : {
          initial: { opacity: 0, transform: 'translateY(16px) scale(0.96)' },
          animate: { opacity: 1, transform: 'translateY(0px) scale(1)', transition: { duration: 0.34, ease: EASE_OUT } },
          exit: { opacity: 0, transform: 'translateY(8px) scale(0.98)', transition: { duration: 0.18, ease: EASE_IN } },
        };

  // Content swaps (tab, step, recovery): old view leaves fast, new one slides in from the side you moved to.
  const swap = {
    initial: (d: number) => (reduceMotion ? { opacity: 0 } : { opacity: 0, transform: `translateX(${d * 24}px)` }),
    animate: { opacity: 1, transform: 'translateX(0px)', transition: { duration: 0.3, ease: EASE_OUT } },
    exit: (d: number) =>
      reduceMotion
        ? { opacity: 0, transition: { duration: 0.12 } }
        : { opacity: 0, transform: `translateX(${d * -24}px)`, transition: { duration: 0.14, ease: EASE_IN } },
  };
  // Discard modal: pops in from 0.96. On Discard it sinks with the sheet; on Keep editing it fades in place.
  const confirmMotion = {
    initial: reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 0 },
    animate: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.2, ease: EASE_OUT } },
    exit: (discard: boolean) =>
      reduceMotion
        ? { opacity: 0, transition: { duration: 0.15 } }
        : discard
          ? { opacity: 0, scale: 0.96, y: 48, transition: { duration: 0.24, ease: EASE_DRAWER } }
          : { opacity: 0, scale: 0.96, transition: { duration: 0.16, ease: EASE_IN } },
  };
  const viewKey = `${screen}-${loginMode}-${regStep}-${registered ? 'done' : 'form'}`;

  return createPortal(
    <>
    <AnimatePresence onExitComplete={resetAll}>
      {open && (
        <div key="auth" className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6">
          <motion.div
            aria-hidden="true"
            className="absolute inset-0 bg-scrim/40 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.3 } }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            onClick={() => requestCloseRef.current()}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            {...panelMotion}
            drag={canDrag ? 'y' : false}
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.9 }}
            onDragEnd={onDragEnd}
            className="relative w-full sm:max-w-[500px] md:max-w-[900px] h-[min(92dvh,720px)] sm:h-[min(700px,calc(100dvh-48px))] flex
              bg-surface rounded-t-banner sm:rounded-banner shadow-[0_24px_64px_rgb(18_48_79/0.28)] outline-none overflow-hidden"
          >
            <BrandSide screen={screen} step={brandStep} />

            <div className="relative flex-1 min-w-0 flex flex-col">
              {/* Header: on phones it's the grab area — pull it down to close the sheet */}
              <div
                className="shrink-0 relative px-5 pt-2.5 pb-3 sm:px-9 sm:pt-8 sm:pb-0 max-sm:touch-none max-sm:border-b max-sm:border-hairline"
                onPointerDown={e => {
                  if (!canDrag || (e.target as HTMLElement).closest('button')) return;
                  dragControls.start(e);
                }}
              >
              <span aria-hidden="true" className="sm:hidden block mx-auto mb-2.5 w-9 h-[5px] rounded-full bg-hairline cursor-grab active:cursor-grabbing" />

              <button
                type="button"
                onClick={() => requestCloseRef.current()}
                aria-label={t('Close')}
                className="absolute top-4 right-3 sm:top-4 sm:right-4 w-11 h-11 grid place-items-center rounded-control text-muted hover:bg-mist hover:text-navy-ink cursor-pointer
                  transition-[background-color,color,scale] duration-150 ease-out-strong active:scale-[0.94]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>

              {/* Sign in | Sign up, with an indicator that slides between them */}
              {showTabs && (
                <div role="tablist" aria-label={t('Account')} className="grid grid-cols-2 p-1 w-[15rem] max-sm:mx-auto sm:w-auto sm:mr-10 sm:max-w-[320px] rounded-control bg-mist">
                  {(['login', 'register'] as const).map(s => {
                    const selected = screen === s;
                    return (
                      <button
                        key={s}
                        role="tab"
                        type="button"
                        aria-selected={selected}
                        onClick={() => switchTo(s)}
                        className={`relative min-h-10 rounded-lg text-meta font-semibold cursor-pointer transition-colors duration-200
                          ${selected ? 'text-navy-ink' : 'text-muted hover:text-navy-ink'}`}
                      >
                        {selected && (
                          <motion.span
                            layoutId="auth-tab"
                            aria-hidden="true"
                            className="absolute inset-0 rounded-lg bg-surface shadow-[0_1px_3px_rgb(18_48_79/0.14)]"
                            transition={reduceMotion ? { duration: 0 } : { duration: 0.28, ease: EASE_OUT }}
                          />
                        )}
                        <span className="relative">{s === 'login' ? t('Sign in') : t('Sign up')}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {/* Phones without tabs (reset password, thank-you): keep the header height for the close button */}
              {!showTabs && <div aria-hidden="true" className="sm:hidden h-9" />}
              </div>

              <div className="flex-1 min-h-0 flex flex-col overflow-y-auto overscroll-contain px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-9 sm:pb-8">
              <AnimatePresence mode="wait" initial={false} custom={dir}>
                <motion.div key={viewKey} custom={dir} variants={swap} initial="initial" animate="animate" exit="exit" className="pb-7">
                  {/* Title */}
                  <div className={showTabs ? 'mt-6 sm:mt-7 max-sm:text-center' : 'mt-5 sm:mt-2 sm:pr-12'}>
                    {screen === 'login' && loginMode !== 'login' && loginMode !== 'newpw' && (
                      <button
                        type="button"
                        onClick={() => {
                          setResent(false);
                          setMode(loginMode === 'sent' ? 'forgot' : 'login', -1);
                        }}
                        className="group -ml-1 mb-3 inline-flex items-center gap-1.5 min-h-10 px-1 text-meta font-semibold text-muted hover:text-navy-ink cursor-pointer transition-colors"
                      >
                        <ArrowLeft className="w-4 h-4 transition-transform duration-150 ease-out-strong group-hover:-translate-x-0.5" aria-hidden="true" />
                        {t('Back')}
                      </button>
                    )}
                    <h2 id={titleId} className="text-[1.625rem] sm:text-[1.875rem] font-bold text-navy-ink leading-[1.15] tracking-[-0.02em] text-balance">
                      {title}
                    </h2>
                    <p className="mt-1.5 text-[0.9375rem] sm:text-base leading-relaxed text-muted text-pretty">{subtitle}</p>
                  </div>

                  {/* ---------- Sign in ---------- */}
                  {screen === 'login' && loginMode === 'login' && (
                    <form noValidate onSubmit={submitLogin} role="tabpanel" className="mt-2">
                      {!usingSupabase && <NotConnected />}
                      <ErrorSummary show={Object.keys(loginErrors).length > 0} />
                      <Field label={t('Email')} required error={te(loginErrors.identifier)}>
                        {p => (
                          <Input
                            {...p}
                            type="email"
                            autoComplete="username"
                            autoCapitalize="none"
                            autoCorrect="off"
                            inputMode="email"
                            placeholder={t('e.g. juan@email.com')}
                            value={identifier}
                            onChange={e => setIdentifier(e.target.value)}
                          />
                        )}
                      </Field>
                      <Field label={t('Password')} required error={te(loginErrors.password)}>
                        {p => (
                          <PasswordInput
                            {...p}
                            placeholder={t('Enter your password')}
                            autoComplete="current-password"
                            enterKeyHint="go"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                          />
                        )}
                      </Field>
                      <div className="flex flex-wrap items-center justify-between gap-x-4 mt-1 mb-4">
                        <AuthCheck checked={remember} onChange={setRemember}>
                          {t('Remember me')}
                        </AuthCheck>
                        <TextButton className="text-meta" onClick={() => setMode('forgot', 1)}>
                          {t('Forgot password?')}
                        </TextButton>
                      </div>
                      <Button variant="brand" type="submit" fullWidth disabled={!!busy || pending}>
                        {pending || (busy && busy !== 'guest') ? t('Signing in…') : t('Sign in')}
                      </Button>
                    </form>
                  )}

                  {/* ---------- Forgot password ---------- */}
                  {screen === 'login' && loginMode !== 'login' && (
                    <form noValidate onSubmit={submitForgot} className="mt-2">
                      <ErrorSummary show={Object.keys(loginErrors).length > 0} />
                      {loginMode === 'forgot' ? (
                        <Field label={t('Email')} required error={te(loginErrors.identifier)}>
                          {p => (
                            <Input
                              {...p}
                              type="email"
                              inputMode="email"
                              placeholder={t('e.g. juan@email.com')}
                              autoComplete="username"
                              autoCapitalize="none"
                              autoCorrect="off"
                              value={identifier}
                              onChange={e => setIdentifier(e.target.value)}
                            />
                          )}
                        </Field>
                      ) : loginMode === 'sent' ? (
                        <ol className="mt-4 grid gap-3">
                          {['Open the email “Reset your password” (check Spam too)', 'Tap “Reset password” in it, on this phone or computer', 'Choose a new password; you will be signed in'].map((s, i) => (
                            <li key={s} className="flex items-center gap-3 text-meta text-ink">
                              <span className="w-7 h-7 shrink-0 rounded-full grid place-items-center bg-navy-tint text-navy-ink text-label font-bold">{i + 1}</span>
                              {t(s)}
                            </li>
                          ))}
                        </ol>
                      ) : (
                        <>
                          <Field label={t('New password')} required error={te(loginErrors.newPassword)}>
                            {p => (
                              <PasswordInput
                                {...p}
                                placeholder={t('Create a new password')}
                                autoComplete="new-password"
                                value={newPassword}
                                onChange={e => setNewPasswordValue(e.target.value)}
                              />
                            )}
                          </Field>
                          <PasswordRules value={newPassword} />
                        </>
                      )}
                      <Button variant="brand" type="submit" fullWidth className="mt-6" disabled={!!busy || pending}>
                        {pending
                          ? t('Please wait…')
                          : loginMode === 'forgot'
                            ? t('Send reset link')
                            : loginMode === 'sent'
                              ? t('Back to sign in')
                              : t('Save and sign in')}
                      </Button>
                      {loginMode === 'sent' && (
                        <p className="mt-3 text-center text-meta text-muted" aria-live="polite">
                          {resent ? (
                            t('Sent again. It can take a minute to arrive.')
                          ) : (
                            <>
                              {t('Didn’t get it?')} <TextButton onClick={resend} disabled={pending}>{t('Send it again')}</TextButton>
                            </>
                          )}
                        </p>
                      )}
                    </form>
                  )}

                  {/* ---------- Sign up ---------- */}
                  {screen === 'register' && !registered && (
                    <form noValidate onSubmit={submitRegister} role="tabpanel" className="mt-5">
                      {!usingSupabase && <NotConnected />}
                      {/* Stepper: two named steps joined by a line that fills as you move on */}
                      <ol className="flex items-center gap-3" aria-label={t('Step {step} of {total}', { step: regStep, total: 2 })}>
                        {REG_STEPS.map((label, i) => {
                          const n = (i + 1) as 1 | 2;
                          const done = regStep > n;
                          const current = regStep === n;
                          return (
                            <React.Fragment key={label}>
                              {i > 0 && (
                                <span aria-hidden="true" className="flex-1 h-0.5 rounded-full bg-hairline overflow-hidden">
                                  <span className={`block h-full bg-navy origin-left transition-transform duration-300 ease-out-strong ${regStep > 1 ? 'scale-x-100' : 'scale-x-0'}`} />
                                </span>
                              )}
                              <li aria-current={current ? 'step' : undefined} className="flex items-center gap-2 shrink-0">
                                <span
                                  className={`w-6 h-6 rounded-full grid place-items-center text-label font-bold transition-colors duration-300
                                    ${done || current ? 'bg-navy text-white' : 'bg-mist text-muted border border-hairline'}`}
                                >
                                  {done ? <Check className="w-3.5 h-3.5" strokeWidth={3} aria-hidden="true" /> : n}
                                </span>
                                <span className={`text-meta font-semibold ${current ? 'text-navy-ink' : 'text-muted'}`}>{t(label)}</span>
                              </li>
                            </React.Fragment>
                          );
                        })}
                      </ol>
                      <ErrorSummary show={Object.keys(regErrors).length > 0} />

                      {regStep === 1 ? (
                        <>
                          <Field label={t('Full name')} required error={te(regErrors.name)}>
                            {p => (
                              <Input
                                {...p}
                                autoComplete="name"
                                autoCapitalize="words"
                                placeholder={t('e.g. Juan Dela Cruz')}
                                value={regName}
                                onChange={e => setRegName(capitalizeWords(e.target.value))}
                              />
                            )}
                          </Field>
                          <Field label={t('Home address')} required error={te(regErrors.address)}>
                            {p => (
                              <Input
                                {...p}
                                autoComplete="street-address"
                                placeholder={t('e.g. 12 Rizal St., Purok 3')}
                                value={regAddress}
                                onChange={e => setRegAddress(e.target.value)}
                              />
                            )}
                          </Field>
                          <Field label={t('Mobile number')} optional error={te(regErrors.mobile)}>
                            {p => (
                              <Input
                                {...p}
                                type="tel"
                                inputMode="numeric"
                                autoComplete="tel-national"
                                placeholder={t('e.g. 0917 123 4567')}
                                maxLength={13}
                                value={regMobile}
                                onChange={e => setRegMobile(formatMobile(e.target.value))}
                              />
                            )}
                          </Field>
                          <Button variant="brand" type="submit" fullWidth className="mt-6">
                            {t('Continue')}
                          </Button>
                        </>
                      ) : (
                        <>
                          <Field label={t('Email')} required error={te(regErrors.email)}>
                            {p => (
                              <Input
                                {...p}
                                type="email"
                                inputMode="email"
                                autoComplete="email"
                                autoCapitalize="none"
                                autoCorrect="off"
                                placeholder={t('e.g. juan@email.com')}
                                value={regEmail}
                                onChange={e => setRegEmail(e.target.value)}
                              />
                            )}
                          </Field>
                          <Field label={t('Password')} required error={te(regErrors.password)}>
                            {p => (
                              <PasswordInput
                                {...p}
                                placeholder={t('Create a password')}
                                autoComplete="new-password"
                                value={regPassword}
                                onChange={e => setRegPassword(e.target.value)}
                              />
                            )}
                          </Field>
                          <PasswordRules value={regPassword} />
                          <AuthCheck className="mt-4" checked={regAgree} onChange={setRegAgree} error={te(regErrors.agree)}>
                            {t('I agree to the')} <LegalLink onOpen={() => setLegal('terms')}>{t('Terms')}</LegalLink> {t('and')}{' '}
                            <LegalLink onOpen={() => setLegal('privacy_notice')}>{t('Privacy Notice')}</LegalLink>
                          </AuthCheck>
                          <div className="grid grid-cols-[auto_1fr] gap-3 mt-5">
                            <Button
                              variant="outline"
                              onClick={() => {
                                setRegErrors({});
                                setDir(-1);
                                setRegStep(1);
                              }}
                            >
                              {t('Back')}
                            </Button>
                            <Button variant="brand" type="submit" disabled={pending}>
                              {pending ? t('Signing up…') : t('Sign up')}
                            </Button>
                          </div>
                        </>
                      )}
                    </form>
                  )}

                  {/* ---------- Sign up done ---------- */}
                  {screen === 'register' && registered && (
                    <div role="status" className="mt-6">
                      <span className="w-14 h-14 rounded-full grid place-items-center bg-success-bg text-success-fg animate-pop" aria-hidden="true">
                        <CheckCircle2 className="w-7 h-7" strokeWidth={1.8} />
                      </span>
                      {needsEmailConfirm ? (
                        <p className="mt-5">
                          {t('Confirm your email with the link sent to')} <b className="font-semibold [overflow-wrap:anywhere]">{regEmail}</b>, {t('then sign in.')}
                        </p>
                      ) : (
                        <p className="mt-5">
                          {t('Sign in with')} <b className="font-semibold [overflow-wrap:anywhere]">{regEmail || t('your email')}</b>. {t('You can send requests once staff verify you.')}
                        </p>
                      )}
                      <ol className="mt-6 grid gap-3 border-t border-hairline pt-5">
                        {['Staff check your details', 'Your account is verified', 'Send your first request'].map(
                          (s, i) => (
                            <li key={s} className="flex items-center gap-3 text-meta text-ink">
                              <span className="w-7 h-7 shrink-0 rounded-full grid place-items-center bg-navy-tint text-navy-ink text-label font-bold">{i + 1}</span>
                              {t(s)}
                            </li>
                          ),
                        )}
                      </ol>
                      <Button variant="brand" fullWidth className="mt-7" onClick={resetRegistration}>
                        {t('Back to sign in')}
                      </Button>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>

              {/* Guest way out, always one tap away */}
              {showTabs && (
                <p className="text-center text-meta mt-auto pt-5 border-t border-hairline">
                  <span className="text-muted">{t('Not a resident?')} </span>
                  <TextButton onClick={() => onEnter('guest')} disabled={!!busy}>
                    {busy === 'guest' ? t('Opening…') : t('Continue as guest')}
                  </TextButton>
                </p>
              )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
    <AnimatePresence custom={discarding} onExitComplete={() => setDiscarding(false)}>
      {open && confirmClose && (
        <div key="confirm" className="fixed inset-0 z-[60] flex items-center justify-center p-6">
          <motion.div
            aria-hidden="true"
            className="absolute inset-0 bg-scrim/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.2 } }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            onClick={() => setConfirmClose(false)}
          />
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={`${titleId}-discard`}
            className="relative w-full max-w-[21rem] bg-surface rounded-[24px] p-6 shadow-[0_24px_64px_rgb(18_48_79/0.3)] text-center"
            custom={discarding}
            variants={confirmMotion}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <span aria-hidden="true" className="mx-auto w-12 h-12 rounded-full grid place-items-center bg-danger-bg text-danger-fg">
              <CircleAlert className="w-6 h-6" strokeWidth={2} />
            </span>
            <h2 id={`${titleId}-discard`} className="mt-4 text-[1.1875rem] leading-tight font-bold text-navy-ink tracking-[-0.01em]">
              {t('Discard your changes?')}
            </h2>
            <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted text-balance">
              {t('Anything you’ve entered will be lost.')}
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <Button variant="outline" size="sm" className="whitespace-nowrap" autoFocus onClick={() => setConfirmClose(false)}>
                {t('Keep editing')}
              </Button>
              <Button
                variant="danger"
                size="sm"
                className="whitespace-nowrap"
                onClick={() => {
                  setDiscarding(true);
                  setConfirmClose(false);
                  onClose();
                }}
              >
                {t('Discard')}
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
    <LegalSheet id={open ? legal : null} onClose={() => setLegal(null)} />
    </>,
    document.body,
  );
};
