import { useEffect, useRef } from 'react';

type Errors<K extends string> = Partial<Record<K, string>>;

/** How long typing must pause before a new mistake is pointed out (so half-typed text isn't flagged). */
const PAUSE = 700;

/**
 * Form errors that react while the person types, not only when they press Send.
 *
 * - A field shows its error once they pause typing in it (or leave it), e.g. a mobile number with
 *   too few digits.
 * - An error that's showing goes away the moment the field is fixed, and changes if the mistake does.
 * - Fields they haven't typed in stay quiet until Send (the form's own submit still shows all).
 * - An error from the server (say "That email already has an account") stays until that field changes.
 *
 * `values` holds the current value of each field, keyed like the errors; `validate` returns the
 * errors for the current values (the same function the submit button uses).
 */
export function useInstantErrors<K extends string>(
  values: Partial<Record<K, unknown>>,
  validate: () => Errors<K>,
  setErrors: (update: (prev: Errors<K>) => Errors<K>) => void,
) {
  const last = useRef(values);
  const dirty = useRef(new Set<K>());
  const timer = useRef<number>(0);
  const check = useRef(validate);
  check.current = validate;

  const skip = useRef(false);

  useEffect(() => {
    const changed = (Object.keys(values) as K[]).filter(k => !Object.is(last.current[k], values[k]));
    last.current = values;
    // The form was just cleared (reset): the emptied fields aren't mistakes.
    if (skip.current) {
      skip.current = false;
      return;
    }
    if (!changed.length) return;
    // Typing changes one field at a time. Many at once means the form was filled in by the app
    // (an item opened for editing, a form cleared), which isn't the person's mistake.
    if (changed.length === 1) dirty.current.add(changed[0]);
    else dirty.current.clear();

    // Right away: fields already showing an error, so fixing one clears it at once.
    const now = check.current();
    setErrors(prev => {
      let next = prev;
      for (const k of changed) {
        if (!(k in prev) || prev[k] === now[k]) continue;
        next = next === prev ? { ...prev } : next;
        if (now[k]) next[k] = now[k];
        else delete next[k];
      }
      return next;
    });

    // After a pause: point out new mistakes in the fields they've typed in.
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const later = check.current();
      setErrors(prev => {
        let next = prev;
        for (const k of dirty.current) {
          const v = later[k];
          if (!v || prev[k] === v) continue;
          next = next === prev ? { ...prev } : next;
          next[k] = v;
        }
        return next;
      });
    }, PAUSE);
  });

  useEffect(() => () => window.clearTimeout(timer.current), []);

  /** Forget what was typed (after the form is sent or cleared), so a fresh form starts quiet. */
  return {
    reset: () => {
      skip.current = true;
      dirty.current.clear();
      window.clearTimeout(timer.current);
    },
  };
}
