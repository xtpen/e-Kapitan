import React from 'react';
import { translate, useLanguage, useT, type Vars } from './index';

/**
 * Translated text that keeps the width of its wider language on tablets and desktops, so switching
 * between English and Filipino changes the words but never pushes the buttons and links beside them
 * around. The other language sits invisibly in the same grid cell to hold the width; it is hidden
 * from screen readers and skipped on phones, where layouts are tuned to the current language.
 */
export const SteadyText: React.FC<{ text: string; vars?: Vars; align?: 'start' | 'center' | 'end' }> = ({
  text,
  vars,
  align = 'center',
}) => {
  const t = useT();
  const lang = useLanguage();
  const shown = t(text, vars);
  const other = translate(lang === 'fil' ? 'en' : 'fil', text, vars);
  if (other === shown) return <>{shown}</>;
  const justify = align === 'start' ? 'justify-items-start' : align === 'end' ? 'justify-items-end' : 'justify-items-center';
  return (
    <span className={`inline-grid ${justify}`}>
      <span className="[grid-area:1/1]">{shown}</span>
      <span aria-hidden="true" className="[grid-area:1/1] invisible max-sm:hidden select-none">
        {other}
      </span>
    </span>
  );
};
