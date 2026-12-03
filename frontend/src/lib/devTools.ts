import { useSyncExternalStore } from 'react';
import { MotionGlobalConfig } from 'motion/react';

/*
 * Developer settings (Settings → Developer, `npm run dev` only). Switches that change how the app
 * behaves on this browser tab, to test what people see when things are slow, broken or unusual.
 *
 * - Kept in sessionStorage: they survive a reload but end when the tab closes, so a forgotten
 *   "Saves fail" can't follow you around.
 * - Never active in the real app (`npm run build`): every entry point checks import.meta.env.DEV.
 */

export interface DevFlags {
  /** Every server call waits 2.5 seconds first. */
  slowNet: boolean;
  /** Every server call fails as if there were no internet. */
  offline: boolean;
  /** Every save (send, change, delete) fails with a server error. Reading still works. */
  failSaves: boolean;
  /** Ask Kap's server answers with an error. */
  askKapDown: boolean;
  /** Animations play 5 times slower. */
  slowMotion: boolean;
  /** Every animation and transition is skipped. */
  noMotion: boolean;
  /** In Filipino, text with no Filipino version yet starts with [EN]. */
  markUntranslated: boolean;
  /** Outlines everything you can tap; red when it's smaller than a fingertip. */
  tapAreas: boolean;
}

const OFF: DevFlags = {
  slowNet: false,
  offline: false,
  failSaves: false,
  askKapDown: false,
  slowMotion: false,
  noMotion: false,
  markUntranslated: false,
  tapAreas: false,
};

const KEY = 'ekapitan:dev-tools';
const SLOW_MS = 2500;

const load = (): DevFlags => {
  if (!import.meta.env.DEV) return OFF;
  try {
    return { ...OFF, ...JSON.parse(sessionStorage.getItem(KEY) ?? '{}') };
  } catch {
    return OFF;
  }
};

let flags: DevFlags = load();
const listeners = new Set<() => void>();

export const getDevFlags = () => flags;

export const setDevFlag = <K extends keyof DevFlags>(key: K, value: DevFlags[K]) => {
  if (!import.meta.env.DEV) return;
  flags = { ...flags, [key]: value };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(flags));
  } catch {
    /* lasts until reload */
  }
  applyLook();
  listeners.forEach(l => l());
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The current switches (re-renders when one changes). */
export const useDevFlags = () => useSyncExternalStore(subscribe, getDevFlags, getDevFlags);

/** How many "pretend something went wrong" switches are on (shown as a warning badge). */
export const troubleCount = (f: DevFlags) => [f.slowNet, f.offline, f.failSaves, f.askKapDown].filter(Boolean).length;

/**
 * Demo mode has no server, so saves would always work instantly. With a "pretend" switch on, a
 * demo save waits and/or fails like a real one would. null = save normally.
 */
export const devTrouble = (): { delay: number; error?: string } | null => {
  if (!import.meta.env.DEV) return null;
  const { slowNet, offline, failSaves } = flags;
  if (!slowNet && !offline && !failSaves) return null;
  const delay = slowNet ? SLOW_MS : 500;
  if (offline) return { delay, error: 'Failed to fetch' };
  if (failSaves) return { delay, error: 'Pretend server error (Developer settings)' };
  return { delay };
};

/* ---------- Real server calls (connected mode, Ask Kap) ---------- */

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const patchFetch = () => {
  const real = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
    const { slowNet, offline, failSaves, askKapDown } = flags;
    if (slowNet) await wait(SLOW_MS);
    if (offline) throw new TypeError('Failed to fetch');
    if (askKapDown && url.includes('/api/ai-assistant')) return json(503, { error: 'Ask Kap is down (Developer settings)' });
    // Saves: database writes and file uploads. Signing in and out stays possible.
    const isSave = method !== 'GET' && method !== 'HEAD' && !url.includes('/auth/v1/') && !url.includes('/api/') && !url.includes('/rpc/track_request');
    if (failSaves && isSave) return json(500, { message: 'Pretend server error (Developer settings)', code: 'DEV' });
    return real(input, init);
  };
};

/* ---------- Look and feel checks ---------- */

const STYLE = `
html.dev-no-motion *, html.dev-no-motion *::before, html.dev-no-motion *::after {
  animation: none !important; transition: none !important;
}
html.dev-tap-areas :is(a[href], button, [role=button], [role=tab], [role=radio], [role=switch], [role=checkbox], input, select, textarea, summary) {
  outline: 1px dashed #2563eb !important; outline-offset: 1px;
}
html.dev-tap-areas [data-dev-small] { outline: 2px solid #dc2626 !important; }
`;

const TAPPABLE = 'a[href], button, [role=button], [role=tab], [role=radio], [role=switch], [role=checkbox], input:not([type=hidden]), select, textarea, summary';
/** Smaller than this on both sides is hard to hit with a finger (WCAG 2.5.8 minimum is 24px). */
const MIN_TAP = 24;

let motionLoop = 0;
let tapTimer = 0;

const markSmallTargets = () => {
  document.querySelectorAll('[data-dev-small]').forEach(el => el.removeAttribute('data-dev-small'));
  document.querySelectorAll<HTMLElement>(TAPPABLE).forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return;
    if (r.width < MIN_TAP || r.height < MIN_TAP) el.setAttribute('data-dev-small', '');
  });
};

const applyLook = () => {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  html.classList.toggle('dev-no-motion', flags.noMotion);
  MotionGlobalConfig.skipAnimations = flags.noMotion;

  // Slow motion: CSS animations, transitions and most screen animations run through the browser's
  // animation engine, which can play them at a fifth of the speed.
  cancelAnimationFrame(motionLoop);
  const rate = flags.slowMotion ? 0.2 : 1;
  const tick = () => {
    for (const a of document.getAnimations()) if (a.playbackRate !== rate) a.playbackRate = rate;
    if (flags.slowMotion) motionLoop = requestAnimationFrame(tick);
  };
  tick();

  html.classList.toggle('dev-tap-areas', flags.tapAreas);
  window.clearInterval(tapTimer);
  if (flags.tapAreas) {
    markSmallTargets();
    tapTimer = window.setInterval(markSmallTargets, 1000);
  } else {
    document.querySelectorAll('[data-dev-small]').forEach(el => el.removeAttribute('data-dev-small'));
  }
};

/** Called once at startup (main.tsx), only while building the app. */
export const installDevTools = () => {
  if (!import.meta.env.DEV || typeof window === 'undefined') return;
  const style = document.createElement('style');
  style.textContent = STYLE;
  document.head.appendChild(style);
  patchFetch();
  applyLook();
};

/** Text added before Filipino-mode text that has no translation yet. */
export const UNTRANSLATED_MARK = '[EN] ';
