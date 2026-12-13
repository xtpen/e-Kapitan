import { useCallback, useEffect, useState } from 'react';

/*
 * "Add to home screen".
 * - Android Chrome, Edge and desktop Chrome offer it through `beforeinstallprompt`: we keep the
 *   event and show the browser's own install dialog when the person taps our button.
 * - iPhone and iPad Safari have no such event: we show how to do it from the Share menu instead.
 * - Already opened from the home screen (standalone), or just installed: nothing to offer.
 */

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(l => l());

if (typeof window !== 'undefined') {
  // Registered once at load, so the event isn't missed before the landing page mounts.
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    notify();
  });
}

const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

/** iPhone / iPad (iPadOS reports as a Mac with touch). */
const isIOS = () =>
  typeof navigator !== 'undefined' &&
  (/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

export type InstallMode = 'prompt' | 'ios' | null;

export function useInstallPrompt() {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force(n => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);

  const mode: InstallMode = isStandalone() ? null : deferred ? 'prompt' : isIOS() ? 'ios' : null;

  /** Shows the browser's install dialog. Resolves true if the person installed it. */
  const install = useCallback(async () => {
    const e = deferred;
    if (!e) return false;
    await e.prompt();
    const { outcome } = await e.userChoice;
    // The event can only be used once.
    deferred = null;
    notify();
    return outcome === 'accepted';
  }, []);

  return { mode, install };
}
