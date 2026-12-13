import React, { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronRight, Download, Share, SquarePlus, Smartphone } from 'lucide-react';
import { Button } from '../../ui/Button';
import { useInstallPrompt } from '../../../lib/useInstallPrompt';
import { useT } from '../../../i18n';
import { useLessMotion } from '../../../context/PreferencesContext';

/*
 * "Add to home screen" on the landing page. Shows only where it can work:
 * - Android / desktop Chrome and Edge: opens the browser's own install dialog.
 * - iPhone / iPad Safari: opens three short steps for the Share menu.
 * - Already installed, or a browser that can't: renders nothing.
 */

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

type Variant = 'menu' | 'card' | 'link';

export const InstallApp: React.FC<{ variant: Variant; onBeforeOpen?: () => void }> = ({ variant, onBeforeOpen }) => {
  const t = useT();
  const { mode, install } = useInstallPrompt();
  const [steps, setSteps] = useState(false);
  if (!mode) return null;

  const start = () => {
    onBeforeOpen?.();
    if (mode === 'prompt') void install();
    else setSteps(true);
  };

  return (
    <>
      {variant === 'menu' && (
        <button
          type="button"
          onClick={start}
          className="w-full min-h-14 px-2 -mx-2 flex items-center gap-4 rounded-tile text-left cursor-pointer
            hover:bg-mist active:bg-mist active:scale-[0.99] transition-[background-color,scale] duration-150"
        >
          <span className="w-11 h-11 shrink-0 rounded-full grid place-items-center bg-navy-tint text-navy-ink">
            <Smartphone className="w-5 h-5" strokeWidth={1.9} aria-hidden="true" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-[1.1875rem] font-semibold text-ink">{t('Add to home screen')}</span>
            <span className="block text-meta text-muted">{t('Open eKapitan like an app')}</span>
          </span>
          <ChevronRight className="w-5 h-5 text-muted" aria-hidden="true" />
        </button>
      )}

      {variant === 'card' && (
        // Icon and words on top, a full-width button below: room for either language on any phone.
        <div className="rounded-card bg-mist border border-hairline p-4 grid grid-cols-[auto_1fr] items-center gap-x-3.5 gap-y-3.5 text-left">
          <span aria-hidden="true" className="w-11 h-11 shrink-0 rounded-[12px] grid place-items-center bg-navy text-white">
            <Smartphone className="w-5 h-5" strokeWidth={1.9} />
          </span>
          <span className="min-w-0">
            <span className="block text-meta font-semibold text-navy-ink">{t('Get eKapitan on your phone')}</span>
            <span className="block text-caption text-muted">{t('No app store needed.')}</span>
          </span>
          <Button variant="brand" size="sm" fullWidth className="col-span-2" onClick={start}>
            {t('Add to home screen')}
          </Button>
        </div>
      )}

      {variant === 'link' && (
        <button
          type="button"
          onClick={start}
          className="mt-3 inline-flex items-center gap-2 min-h-11 text-meta font-semibold text-navy-ink underline-offset-4 hover:underline cursor-pointer"
        >
          <Download className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
          {t('Install the app')}
        </button>
      )}

      <IosSteps open={steps} onClose={() => setSteps(false)} />
    </>
  );
};

/** iPhone / iPad: how to add it from Safari's Share menu. */
const IosSteps: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const t = useT();
  const calm = useLessMotion();
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [open, onClose]);

  const STEPS: [React.ReactNode, string][] = [
    [<Share key="s" className="w-4 h-4" strokeWidth={2} />, t('Tap Share in Safari’s toolbar.')],
    [<SquarePlus key="p" className="w-4 h-4" strokeWidth={2} />, t('Choose Add to Home Screen.')],
    [<Check key="a" className="w-4 h-4" strokeWidth={2.4} />, t('Tap Add. eKapitan appears with your apps.')],
  ];

  return createPortal(
    <AnimatePresence>
      {open && (
        <div key="ios-steps" className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-4 sm:p-6">
          <motion.div
            aria-hidden="true"
            className="absolute inset-0 bg-scrim/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.2 } }}
            exit={{ opacity: 0, transition: { duration: 0.18 } }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="relative w-full max-w-[22rem] bg-surface rounded-[24px] p-6 shadow-[0_24px_64px_rgb(18_48_79/0.3)] mb-[env(safe-area-inset-bottom)]"
            initial={calm ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.26, ease: EASE_OUT } }}
            exit={calm ? { opacity: 0 } : { opacity: 0, y: 16, transition: { duration: 0.16 } }}
          >
            <h2 id={titleId} className="text-[1.1875rem] leading-tight font-bold text-navy-ink tracking-[-0.01em]">
              {t('Add eKapitan to your home screen')}
            </h2>
            <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted">{t('It opens full screen, like an app.')}</p>
            <ol className="mt-5 grid gap-3">
              {STEPS.map(([icon, text], i) => (
                <li key={i} className="flex items-center gap-3">
                  <span aria-hidden="true" className="w-9 h-9 shrink-0 rounded-[10px] grid place-items-center bg-navy-tint text-navy-ink">
                    {icon}
                  </span>
                  <span className="text-[0.9375rem] text-ink">
                    <span className="sr-only">{i + 1}. </span>
                    {text}
                  </span>
                </li>
              ))}
            </ol>
            <Button variant="outline" fullWidth className="mt-6" autoFocus onClick={onClose}>
              {t('Got it')}
            </Button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
};
