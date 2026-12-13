import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useLessMotion } from '../../../context/PreferencesContext';
import { Check } from 'lucide-react';
import { Reveal } from '../../ui';
import { useT } from '../../../i18n';
import { FEATURES, Notice, PreviewFrame, type Feature } from './features';

/*
 * Scroll-driven feature tour. Desktop: each feature's explanation scrolls past on the left while a
 * pinned preview on the right switches to match the block crossing the middle of the screen.
 * Phones and tablets: the same idea stacked, with the preview pinned on top (see MobileTour). Previews swap in sequence (old out fast,
 * then the new one's rows rise in one after another), and everything is still under reduced motion.
 */

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

/** A feature's tab label in the current language ('Ask Kap' is a product name and stays as is). */
const tabOf = (f: Feature, t: ReturnType<typeof useT>) => (f.id === 'ask-kap' ? f.tab : t(f.tab));

const Copy: React.FC<{ index: number }> = ({ index }) => {
  const t = useT();
  const f = FEATURES[index];
  const Icon = f.icon;
  return (
    <div>
      <Reveal y={10} className="flex items-center gap-3">
        <span className="w-11 h-11 rounded-tile grid place-items-center bg-navy-tint text-navy-ink">
          <Icon className="w-5 h-5" strokeWidth={1.8} />
        </span>
        <span className="text-caption font-semibold uppercase tracking-[0.1em] text-muted">
          {String(index + 1).padStart(2, '0')} · {tabOf(f, t)}
        </span>
      </Reveal>
      <Reveal delay={60} y={16}>
        <h3 className="mt-5 text-[1.75rem] sm:text-[2.25rem] lg:text-[2.625rem] leading-[1.1] font-semibold text-navy-ink tracking-[-0.01em] text-balance">{t(f.title)}</h3>
      </Reveal>
      <Reveal as="p" delay={120} y={12} className="mt-4 text-muted text-[1.125rem] lg:text-[1.1875rem] leading-relaxed max-w-[34rem]">
        {t(f.text)}
      </Reveal>
      <ul className="mt-6 grid gap-3 max-w-[34rem]">
        {f.points.map((p, i) => (
          <Reveal as="li" key={p} delay={180 + i * 60} y={8} className="flex gap-3 text-[1rem] lg:text-[1.0625rem] leading-snug text-ink">
            <span className="mt-0.5 w-5 h-5 shrink-0 rounded-full grid place-items-center bg-navy text-white">
              <Check className="w-3 h-3" strokeWidth={3} aria-hidden="true" />
            </span>
            {t(p)}
          </Reveal>
        ))}
      </ul>
    </div>
  );
};

/**
 * Phones and tablets: the same scroll-driven idea as desktop, stacked. The preview pins under the
 * header while each feature's short explanation scrolls up beneath it; whichever explanation crosses
 * the band just below the preview decides what the preview shows. A segmented bar tracks progress.
 */
const MobileTour: React.FC = () => {
  const t = useT();
  const reduceMotion = useLessMotion();
  const [active, setActive] = useState(0);
  const blocks = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      entries => {
        entries.forEach(e => {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index));
        });
      },
      // A thin band about two-thirds down the screen: just under the pinned preview
      { rootMargin: '-66% 0px -30% 0px' },
    );
    blocks.current.forEach(b => b && io.observe(b));
    return () => io.disconnect();
  }, []);

  const f = FEATURES[active];
  const P = f.Panel;
  const goTo = (i: number) => blocks.current[i]?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'end' });

  return (
    <div className="lg:hidden mt-8 relative">
      {/* Pinned stage */}
      <div className="sticky top-16 sm:top-[72px] z-10 -mx-4 px-4 sm:-mx-6 sm:px-6 pt-3 pb-4 bg-surface">
        <PreviewFrame>
          {/* Fixed height so the page never jumps when the preview changes; long panels fade at the bottom */}
          <div className="relative h-[17.5rem] sm:h-[20rem] overflow-hidden [zoom:0.92]" role="img" aria-label={t('Preview: {title}', { title: t(f.title) })}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={f.id}
                className={reduceMotion ? undefined : 'panel-stagger'}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.2, ease: EASE_OUT } }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
              >
                <P />
              </motion.div>
            </AnimatePresence>
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-surface to-transparent" />
          </div>
        </PreviewFrame>

        {/* Progress: one segment per feature; tap to jump */}
        <div className="mt-3 flex items-center gap-3">
          <ol className="flex-1 grid grid-cols-6 gap-1" aria-label={t('Feature tour')}>
            {FEATURES.map((ft, i) => (
              <li key={ft.id}>
                <button
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={i === active ? t('{tab} (showing)', { tab: tabOf(ft, t) }) : tabOf(ft, t)}
                  aria-current={i === active ? 'step' : undefined}
                  className="w-full py-2 cursor-pointer"
                >
                  <span
                    className={`block h-1 rounded-full transition-colors duration-300 ease-out-strong ${i <= active ? 'bg-navy' : 'bg-hairline'}`}
                  />
                </button>
              </li>
            ))}
          </ol>
          <span className="shrink-0 text-caption font-semibold text-navy-ink tabular-nums">
            {active + 1}/{FEATURES.length}
          </span>
        </div>
      </div>

      {/* Explanations that scroll under the stage */}
      {FEATURES.map((ft, i) => {
        const Icon = ft.icon;
        const first = t(ft.text).split(/(?<=\.)\s/)[0];
        return (
          <div
            key={ft.id}
            ref={el => {
              blocks.current[i] = el;
            }}
            data-index={i}
            className="min-h-[44svh] flex flex-col justify-center py-8"
          >
            <Reveal y={10} className="flex items-center gap-2.5 text-caption font-semibold uppercase tracking-[0.1em] text-muted">
              <span className="w-8 h-8 rounded-full grid place-items-center bg-navy-tint text-navy-ink">
                <Icon className="w-4 h-4" strokeWidth={1.9} />
              </span>
              {String(i + 1).padStart(2, '0')} · {tabOf(ft, t)}
            </Reveal>
            <Reveal delay={60} y={14}>
              <h3 className="mt-3 text-[1.5rem] sm:text-[1.875rem] leading-[1.15] font-semibold text-navy-ink tracking-[-0.01em] text-balance">{t(ft.title)}</h3>
            </Reveal>
            <Reveal as="p" delay={120} y={10} className="mt-2 text-muted leading-relaxed max-w-[32rem]">
              {first}
            </Reveal>
          </div>
        );
      })}
    </div>
  );
};

export const FeatureTour: React.FC = () => {
  const t = useT();
  const reduceMotion = useLessMotion();
  const [active, setActive] = useState(0);
  const blocks = useRef<(HTMLDivElement | null)[]>([]);

  // The block crossing the middle band of the viewport decides which preview is pinned.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      entries => {
        entries.forEach(e => {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index));
        });
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    blocks.current.forEach(b => b && io.observe(b));
    return () => io.disconnect();
  }, []);

  const feature = FEATURES[active];
  const Panel = feature.Panel;
  const goTo = (i: number) => blocks.current[i]?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });

  return (
    <>
    <MobileTour />
    <div className="hidden lg:grid lg:grid-cols-[0.9fr_1.1fr] lg:gap-14 xl:gap-16">
      {/* Explanations */}
      <div>
        {FEATURES.map((f, i) => {
          return (
            <div
              key={f.id}
              ref={el => {
                blocks.current[i] = el;
              }}
              data-index={i}
              className="min-h-[56vh] flex items-center"
            >
              <div className="w-full">
                <Copy index={i} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop: pinned preview that follows the explanation in view */}
      <div className="hidden lg:block">
        <div className="sticky top-[calc(50vh-230px)]">
          <div className="relative">
            <PreviewFrame className="[zoom:1.08] xl:[zoom:1.14]">
              <div className="min-h-[318px]" role="img" aria-label={t('Preview: {title}', { title: t(feature.title) })}>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={feature.id}
                    className={reduceMotion ? undefined : 'panel-stagger'}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1, transition: { duration: 0.2, ease: EASE_OUT } }}
                    exit={{ opacity: 0, transition: { duration: 0.12 } }}
                  >
                    <Panel />
                  </motion.div>
                </AnimatePresence>
              </div>
            </PreviewFrame>
            <div className="absolute -bottom-12 -left-8 z-10 pointer-events-none" aria-hidden="true">
              <AnimatePresence mode="wait">
                {feature.notice && (
                  <motion.div
                    key={feature.notice}
                    initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(12px) scale(0.97)' }}
                    animate={{ opacity: 1, transform: 'translateY(0px) scale(1)', transition: { duration: 0.36, ease: EASE_OUT, delay: 0.35 } }}
                    exit={{ opacity: 0, transition: { duration: 0.12 } }}
                  >
                    <Notice text={t(feature.notice)} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Where you are in the tour; click to jump */}
          <ol className="mt-20 flex items-center justify-center gap-2" aria-label={t('Feature tour')}>
            {FEATURES.map((f, i) => (
              <li key={f.id}>
                <button
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={i === active ? t('{tab} (showing)', { tab: tabOf(f, t) }) : tabOf(f, t)}
                  aria-current={i === active ? 'step' : undefined}
                  className="group p-2 cursor-pointer"
                >
                  <span
                    className={`block h-1.5 rounded-full transition-[width,background-color] duration-300 ease-out-strong
                      ${i === active ? 'w-8 bg-navy' : 'w-1.5 bg-hairline group-hover:bg-navy/40'}`}
                  />
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
    </>
  );
};
