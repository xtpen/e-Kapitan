import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { MotionConfig, useReducedMotion } from 'motion/react';
import { useBarangay } from './BarangayContext';
import { PREFERENCES_KEY } from './preferencesStorage';

/*
 * Display, accessibility and notification preferences (Settings page, docs/DESIGN.md).
 * Saved on this device (localStorage) and applied as classes on <html>:
 *   dark            theme tokens switch to the dark set (index.css)
 *   small-text      root font 87.5%
 *   large-text      root font 112.5% (existing Large text mode, shared with BarangayContext)
 *   reduce-motion   animations and transitions collapse to instant; Motion uses reducedMotion="always"
 *   high-contrast   stronger muted text and borders
 *   bold-text       heavier body and label text
 *
 * Changes that repaint the whole page (theme, text size, stronger colors, bold text, language)
 * cross-fade with the View Transitions API where the browser has it, and the control the person
 * tapped stays under their finger while the text reflows. Elsewhere colors fade (.theme-anim).
 */

export type ThemePref = 'light' | 'dark' | 'system';
export type TextSize = 'small' | 'normal' | 'large';
export type Language = 'en' | 'fil';

export interface Preferences {
  theme: ThemePref;
  textSize: TextSize;
  reduceMotion: boolean;
  highContrast: boolean;
  boldText: boolean;
  notifySms: boolean;
  notifyEmail: boolean;
  /** What to send by text or email (the app itself always shows updates). */
  notifyRequests: boolean;
  notifyReminders: boolean;
  notifyAnnouncements: boolean;
  sidebarCollapsed: boolean;
  /** Guided tour: show a short walkthrough the first time each main page opens. */
  tour: boolean;
  /** Tours already finished or skipped (page ids). */
  toursSeen: string[];
  /** Language of the resident portal. */
  language: Language;
}

export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'light',
  textSize: 'normal',
  reduceMotion: false,
  highContrast: false,
  boldText: false,
  notifySms: true,
  notifyEmail: false,
  notifyRequests: true,
  notifyReminders: true,
  notifyAnnouncements: true,
  sidebarCollapsed: false,
  tour: true,
  toursSeen: [],
  language: 'en',
};

const KEY = PREFERENCES_KEY;

/** How long a look change takes to settle (matches .theme-anim in index.css). */
const MORPH_MS = 520;

/**
 * Fixed and sticky bars (top bar, bottom bar) get their own layer for the moment, so they stay on
 * top of the page's text while it changes instead of text scrolled under them showing through.
 */
const nameChrome = (): HTMLElement[] => {
  const els = [...document.querySelectorAll<HTMLElement>('header, .fixed, .sticky')].filter(el => {
    if (el.style.viewTransitionName || el.closest('[inert]')) return false;
    const pos = getComputedStyle(el).position;
    if (pos !== 'fixed' && pos !== 'sticky') return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight;
  });
  els.forEach((el, i) => (el.style.viewTransitionName = `lang-bar-${i}`));
  return els;
};

/** At most this many pieces of text get their own animation; the rest fade with the page. */
const TEXT_CAP = 240;
/** The words change in a short wave spreading out from the language switch. */
const WAVE_MS = 80;
/** How far each new word starts behind its old one (matches lang-in's delay in index.css). */
const HANDOFF_MS = 70;

const hasOwnText = (el: Element) =>
  [...el.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent!.trim() !== '');

/** True when an ancestor that clips (scroll box, carousel) cuts part of this box off. */
const clipped = (el: HTMLElement, r: DOMRect) => {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
    const b = p.getBoundingClientRect();
    if (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1) return true;
  }
  return false;
};

/**
 * True when something else is drawn over this text (a card stacked on another, a bar scrolled
 * over it). Lifted into its own layer it would show through for the moment, so it stays with the page.
 */
const covered = (el: HTMLElement, r: DOMRect) => {
  const y = r.top + r.height / 2;
  return [r.left + 2, r.left + r.width / 2, r.right - 2].some(x => {
    const hit = document.elementFromPoint(x, y);
    return !!hit && !el.contains(hit) && !hit.contains(el);
  });
};

interface TextTarget { el: HTMLElement; name: string; text: string; top: number; box: DOMRect }

/**
 * Language change: every piece of text on screen gets its own view-transition name, so the old
 * words blur away and the new ones settle in place (index.css, .lang-text), like the text is being
 * rewritten where it sits. Reads all boxes first, then writes the names, so layout runs once.
 */
const nameTextTargets = (): TextTarget[] => {
  const vh = window.innerHeight;
  const found: TextTarget[] = [];
  const taken = new Set<HTMLElement>();
  for (const node of document.body.querySelectorAll('*')) {
    if (found.length >= TEXT_CAP) break;
    if (!(node instanceof HTMLElement) || !hasOwnText(node)) continue;
    // A run of text that wraps across lines is several boxes and can't be captured as one,
    // so the block it sits in (the paragraph) is rewritten as a whole instead.
    let el: HTMLElement | null = node;
    while (el && el.getClientRects().length > 1 && getComputedStyle(el).display === 'inline') el = el.parentElement;
    if (!el || el === document.body || taken.has(el) || el.style.viewTransitionName) continue;
    if (el.closest('[inert],script,style,noscript')) continue;
    const rects = el.getClientRects();
    if (rects.length !== 1) continue;
    const r = rects[0];
    if (!r.width || !r.height || r.bottom <= 0 || r.top >= vh) continue;
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    if (clipped(el, r) || covered(el, r)) continue;
    taken.add(el);
    found.push({ el, name: `lang-${found.length}`, text: el.textContent ?? '', top: r.top + r.height / 2, box: r });
  }
  found.forEach(t => {
    t.el.style.viewTransitionName = t.name;
    t.el.style.setProperty('view-transition-class', 'lang-text');
  });
  return found;
};

/**
 * Per-word timing: unchanged words stay still; changed ones turn over in a wave from the switch.
 * Each word's new version follows its old one by the same short beat (index.css), whatever its
 * place in the wave.
 */
const textMorphStyle = (targets: TextTarget[], originY: number) => {
  const vh = window.innerHeight || 1;
  return targets
    .map(t => {
      const sel = (part: 'old' | 'new') => `html.lang-morph::view-transition-${part}(${t.name})`;
      if ((t.el.textContent ?? '') === t.text) return `${sel('old')}{display:none}${sel('new')}{animation:none}`;
      // Pin both versions to the edge the text is aligned to (the edge that stays put), so the
      // words never drift sideways while their box resizes from one language's width to the other's.
      const now = t.el.getBoundingClientRect();
      const x = Math.abs(now.left - t.box.left) < 1 ? 'left' : Math.abs(now.right - t.box.right) < 1 ? 'right' : 'center';
      const y = Math.abs(now.top - t.box.top) < 1 ? 'top' : 'center';
      const pin = `${sel('old')},${sel('new')}{object-position:${x} ${y}}`;
      const delay = Math.round(Math.min(1, Math.abs(t.top - originY) / vh) * WAVE_MS);
      return delay ? `${pin}${sel('old')}{animation-delay:${delay}ms}${sel('new')}{animation-delay:${delay + HANDOFF_MS}ms}` : pin;
    })
    .join('');
};

/** Preferences that change how the whole page looks. */
const REPAINTS: (keyof Preferences)[] = ['theme', 'textSize', 'highContrast', 'boldText', 'language'];

const load = (): Preferences => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const saved = { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) };
    if ((saved.textSize as string) === 'xlarge') saved.textSize = 'large'; // old "Largest"
    return saved;
  } catch {
    return DEFAULT_PREFERENCES;
  }
};

interface PreferencesValue {
  prefs: Preferences;
  /** `anchor`: the control that was tapped; it stays in place on screen while the page reflows. */
  setPref: <K extends keyof Preferences>(key: K, value: Preferences[K], anchor?: Element | null) => void;
  resetPrefs: () => void;
  /** Everything back to how a first visit starts, including language and tours (Settings → Developer). */
  resetAllPrefs: () => void;
  /** The theme actually showing (system resolved). */
  resolvedTheme: 'light' | 'dark';
}

const PreferencesContext = createContext<PreferencesValue | null>(null);

const useSystemDark = () => {
  const query = '(prefers-color-scheme: dark)';
  const [dark, setDark] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setDark(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return dark;
};

export const PreferencesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [prefs, setPrefs] = useState<Preferences>(load);
  const { largeTextMode, setLargeTextMode } = useBarangay();
  const systemDark = useSystemDark();
  const resolvedTheme = prefs.theme === 'system' ? (systemDark ? 'dark' : 'light') : prefs.theme;

  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  /** True while a view transition is doing the animating, so the color fade stays off. */
  const viaTransition = useRef(false);
  /** Cleans up the language change in progress (its view-transition names and styles). */
  const endLangMorph = useRef<(() => void) | null>(null);

  /*
   * Morph to the new look instead of cross-fading:
   *   text size, bold text, colors  CSS transitions on <html> (.theme-anim): the root font size,
   *                                 weights and colors glide, and every rem-sized box follows.
   *   language                      a view transition: every piece of text on screen is rewritten
   *                                 in place (index.css, "Language change"); nothing moves.
   * The tapped control is kept under the finger on every frame until the motion settles.
   */
  const repaint = useCallback((key: keyof Preferences | null, update: () => void, anchor?: Element | null) => {
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void>; ready?: Promise<void> };
    };
    const calm = prefsRef.current.reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const before = anchor?.getBoundingClientRect().top;
    const follow = () => {
      if (!anchor || before === undefined || !anchor.isConnected) return;
      const shift = anchor.getBoundingClientRect().top - before;
      if (Math.abs(shift) > 0.5) window.scrollBy(0, shift);
    };

    if (key === 'language' && !calm && doc.startViewTransition && document.visibilityState === 'visible') {
      // A second tap mid-change: clear the first change's names now, before naming again,
      // so no name is left on two elements and the first one's cleanup can't strip the second's.
      endLangMorph.current?.();
      const named = nameChrome();
      const texts = nameTextTargets();
      const originY = before ?? 0;
      const style = document.createElement('style');
      const end = () => {
        if (endLangMorph.current !== end) return;
        endLangMorph.current = null;
        named.forEach(el => (el.style.viewTransitionName = ''));
        texts.forEach(({ el }) => {
          el.style.viewTransitionName = '';
          el.style.removeProperty('view-transition-class');
        });
        style.remove();
        document.documentElement.classList.remove('lang-morph');
        viaTransition.current = false;
      };
      endLangMorph.current = end;
      viaTransition.current = true;
      document.documentElement.classList.add('lang-morph');
      const vt = doc.startViewTransition(() => {
        flushSync(update);
        follow();
        style.textContent = textMorphStyle(texts, originY);
        document.head.appendChild(style);
      });
      // Skipped (another tap, a resize): the page is already in the new language, nothing to report.
      vt.ready?.catch(() => {});
      vt.finished.catch(() => {}).finally(end);
      return;
    }

    flushSync(update);
    follow();
    if (calm) return;
    const until = performance.now() + MORPH_MS;
    const tick = () => {
      follow();
      if (performance.now() < until) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, []);

  const setPref = useCallback(
    <K extends keyof Preferences>(key: K, value: Preferences[K], anchor?: Element | null) => {
      const update = () => setPrefs(p => ({ ...p, [key]: value }));
      if (REPAINTS.includes(key) && prefsRef.current[key] !== value) repaint(key, update, anchor);
      else update();
    },
    [repaint],
  );
  const resetPrefs = useCallback(() => repaint(null, () => setPrefs(p => ({ ...DEFAULT_PREFERENCES, language: p.language, toursSeen: p.toursSeen, tour: p.tour, sidebarCollapsed: p.sidebarCollapsed }))), [repaint]);
  const resetAllPrefs = useCallback(() => repaint(null, () => setPrefs({ ...DEFAULT_PREFERENCES })), [repaint]);

  // Save on this device.
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch {
      /* private mode: preferences last for this visit only */
    }
  }, [prefs]);

  // Text size and the older Large text switch (header menus, public site) stay in step both ways.
  // BarangayContext starts Large text from the saved size (savedTextSizeIsLarge), so on load both agree;
  // after that, the Large text switch elsewhere updates the size here and the reverse.
  useEffect(() => {
    if (!largeTextMode && prefs.textSize === 'large') setPrefs(p => ({ ...p, textSize: 'normal' }));
    if (largeTextMode && prefs.textSize !== 'large') setPrefs(p => ({ ...p, textSize: 'large' }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [largeTextMode]);
  useEffect(() => {
    const wantLarge = prefs.textSize === 'large';
    if (wantLarge !== largeTextMode) setLargeTextMode(wantLarge);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefs.textSize]);

  // Apply to <html>. After the first paint, a change cross-fades its colors (.theme-anim, index.css).
  // Layout effect, so a view transition's "after" picture already has the new classes.
  const applied = useRef(false);
  useLayoutEffect(() => {
    const html = document.documentElement;
    const animate =
      applied.current && !viaTransition.current && !prefs.reduceMotion && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    applied.current = true;
    let t = 0;
    if (animate) {
      html.classList.add('theme-anim');
      t = window.setTimeout(() => html.classList.remove('theme-anim'), MORPH_MS);
    }
    html.classList.toggle('dark', resolvedTheme === 'dark');
    html.style.colorScheme = resolvedTheme;
    const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (themeMeta) themeMeta.content = resolvedTheme === 'dark' ? '#121417' : '#12304F';
    html.classList.toggle('large-text', prefs.textSize === 'large'); // App.tsx agrees a moment later
    html.classList.toggle('small-text', prefs.textSize === 'small');
    html.classList.remove('xlarge-text');
    html.classList.toggle('reduce-motion', prefs.reduceMotion);
    html.classList.toggle('high-contrast', prefs.highContrast);
    html.classList.toggle('bold-text', prefs.boldText);
    html.lang = prefs.language === 'fil' ? 'fil' : 'en';
    return () => window.clearTimeout(t);
  }, [resolvedTheme, prefs.textSize, prefs.reduceMotion, prefs.highContrast, prefs.boldText, prefs.language]);

  const value = useMemo(() => ({ prefs, setPref, resetPrefs, resetAllPrefs, resolvedTheme }), [prefs, setPref, resetPrefs, resetAllPrefs, resolvedTheme]);

  return (
    <PreferencesContext.Provider value={value}>
      <MotionConfig reducedMotion={prefs.reduceMotion ? 'always' : 'user'}>{children}</MotionConfig>
    </PreferencesContext.Provider>
  );
};

export const usePreferences = () => {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within a PreferencesProvider');
  return ctx;
};

/**
 * True when motion should be kept to a minimum: the device asks for it, or Settings → Less movement
 * is on. Use it for scripted motion (timers, loops, parallax) that CSS and MotionConfig can't reach.
 */
export const useLessMotion = () => {
  const device = useReducedMotion();
  return !!device || usePreferences().prefs.reduceMotion;
};
