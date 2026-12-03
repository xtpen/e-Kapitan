import { useEffect, useRef } from 'react';

/*
 * Back closes what's on top. While a sheet, dialog or menu is open it owns one browser history
 * entry, so the phone's back button, Android's back gesture (with its predictive "peek" of what's
 * underneath) and the browser's Back close it first, instead of leaving the page behind it.
 *
 * - Closed by Back: the entry is already gone; the overlay just closes.
 * - Closed by the app (✕, Done, the backdrop): its entry is removed again with history.back(),
 *   unless the app has already moved to another page (that page's entry replaced it).
 *
 * Entries keep the page's own history state and add `ekOverlay`, so page history (the shells'
 * Back) sees "same page" and ignores these moves.
 */

type Entry = { id: number; close: () => void; viaBack: boolean };
let seq = 0;
const stack: Entry[] = [];
let listening = false;

const onPop = (e: PopStateEvent) => {
  const at: number = (e.state && typeof e.state.ekOverlay === 'number' && e.state.ekOverlay) || 0;
  // Close every overlay opened after the one the history now points at (usually just the top one).
  while (stack.length && stack[stack.length - 1].id > at) {
    const top = stack.pop()!;
    top.viaBack = true;
    top.close();
  }
};

/** True while the current history entry belongs to an open overlay (the shells replace it on navigation). */
export const onOverlayEntry = () => typeof history !== 'undefined' && typeof history.state?.ekOverlay === 'number';

/** Back (button, gesture, browser) closes this overlay while `open` is true. */
export function useBackToClose(open: boolean, onClose: () => void) {
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    const entry: Entry = { id: ++seq, close: () => close.current(), viaBack: false };
    stack.push(entry);
    history.pushState({ ...(history.state ?? {}), ekOverlay: entry.id }, '');
    if (!listening) {
      window.addEventListener('popstate', onPop);
      listening = true;
    }
    return () => {
      const i = stack.indexOf(entry);
      if (i >= 0) stack.splice(i, 1);
      if (entry.viaBack) return;
      // Closed by the app: drop its history entry once React has finished (a navigation in the
      // same tap replaces the entry instead, and then there's nothing to drop).
      window.setTimeout(() => {
        if (history.state?.ekOverlay === entry.id) history.back();
      }, 0);
    };
  }, [open]);
}
