import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/*
 * The Supabase connection (database, sign-in, file uploads). See supabase/schema.sql.
 *
 * It reads frontend/.env.local. If those values are missing, `supabase` is null and the app
 * runs on demo data with no sign-in (guests only; Developer → Who you are while building the app).
 */

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** The page was opened from the "Reset password" email link. Read before Supabase clears the address. */
export const openedFromResetLink = typeof window !== 'undefined' && /type=recovery/.test(window.location.hash + window.location.search);

/** "Remember me": keep the session after the browser closes (localStorage) or only for this visit (sessionStorage). */
const REMEMBER_KEY = 'ekapitan:remember';
const safe = <T,>(fn: () => T, fallback: T): T => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};
export const setRememberMe = (on: boolean) => safe(() => localStorage.setItem(REMEMBER_KEY, on ? '1' : '0'), undefined);
const remembered = () => safe(() => localStorage.getItem(REMEMBER_KEY) !== '0', true);

const sessionStore = {
  getItem: (k: string) => safe(() => localStorage.getItem(k) ?? sessionStorage.getItem(k), null),
  setItem: (k: string, v: string) =>
    safe(() => {
      (remembered() ? localStorage : sessionStorage).setItem(k, v);
      (remembered() ? sessionStorage : localStorage).removeItem(k);
    }, undefined),
  removeItem: (k: string) =>
    safe(() => {
      localStorage.removeItem(k);
      sessionStorage.removeItem(k);
    }, undefined),
};

// Tests (npm test) always use demo data, so they never touch the real database.
const enabled = Boolean(url && key) && import.meta.env.MODE !== 'test';

const makeClient = (): SupabaseClient | null => {
  if (!enabled || !url || !key) {
    // A live site without keys would quietly run on sample data: make that loud for whoever deploys it.
    if (import.meta.env.PROD) console.error('eKapitan: VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are missing. The site is running on sample data only.');
    return null;
  }
  try {
    return createClient(url, key, { auth: { storage: sessionStore, persistSession: true, autoRefreshToken: true } });
  } catch (e) {
    // A mistyped URL used to crash the whole page before anything showed.
    console.error('eKapitan: VITE_SUPABASE_URL is not a valid address. Running on sample data.', e);
    return null;
  }
};

export const supabase: SupabaseClient | null = makeClient();

/**
 * A saved sign-in from an earlier visit exists, so the page should wait for Supabase to restore it
 * instead of flashing the welcome page first.
 */
export const hasSavedSession = (): boolean =>
  supabase !== null && safe(() => [localStorage, sessionStorage].some(s => Object.keys(s).some(k => /^sb-.+-auth-token$/.test(k))), false);

/** True when the app talks to the real database; false means demo data. */
export const usingSupabase = supabase !== null;

/** Turn Supabase's English error messages into plain words for residents. */
export const friendlyAuthError = (message: string): string => {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'That email and password don’t match. Check them and try again.';
  if (m.includes('email not confirmed')) return 'Confirm your email first. Open the link we sent to your inbox.';
  if (m.includes('already registered') || m.includes('already been registered')) return 'This email already has an account. Sign in instead.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Too many tries. Wait a minute, then try again.';
  if (m.includes('token has expired') || m.includes('invalid otp') || m.includes('otp')) return 'That code is wrong or expired. Request a new one.';
  if (m.includes('password should be') || m.includes('weak password')) return 'Choose a stronger password: at least 8 characters, letters and numbers.';
  if (m.includes('failed to fetch') || m.includes('network')) return 'Can’t reach the server. Check your internet connection.';
  return 'Something went wrong. Please try again.';
};
