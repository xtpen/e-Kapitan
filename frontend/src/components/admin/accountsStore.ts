/*
 * Residents' accounts for staff: one shared list, so the sidebar badge, the Overview,
 * the Residents banner and Admin → Accounts always agree.
 * Connected: loaded from Supabase (lib/db/accounts.ts). Demo mode: a few sample accounts.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { usingSupabase } from '../../lib/supabase';
import { RECENT_DAYS, VERIFIED_PAGE, loadAccounts, searchVerified, type AccountRecord } from '../../lib/db/accounts';

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();

const DEMO: AccountRecord[] = [
  {
    id: 'demo-acc-1',
    name: 'Maria Corazon Santos',
    email: 'maria.santos@example.com',
    mobile: '09171234567',
    address: '12 Rizal Street, Purok 1',
    createdAt: hoursAgo(3),
    status: 'pending',
  },
  {
    id: 'demo-acc-2',
    name: 'Paolo Dela Cruz',
    email: 'paolo.dc@example.com',
    mobile: '09998887766',
    address: '45 Mabini Street, Purok 3',
    createdAt: hoursAgo(26),
    status: 'pending',
  },
  {
    id: 'demo-acc-3',
    name: 'Liza Ramos',
    email: 'liza.ramos@example.com',
    mobile: '09185550101',
    address: '8 Camia Street, Purok 4',
    createdAt: hoursAgo(72),
    status: 'rejected',
    rejectionReason: 'The ID photo is too blurry to read. Please visit the barangay hall with your ID.',
  },
  {
    id: 'demo-acc-4',
    name: 'Andrea Medina Aquino',
    email: 'andrea.aquino@example.com',
    mobile: '09271112233',
    address: '30 Sampaguita Street, Purok 2',
    createdAt: hoursAgo(120),
    status: 'verified',
    verifiedAt: hoursAgo(96),
    residentNumber: 'B4A-2016-1288',
  },
];

interface State {
  /** Waiting and not-verified accounts (and, in demo mode, the verified ones too). */
  rows: AccountRecord[];
  /** How many accounts are verified in all (from the database, not just what's loaded). */
  verifiedTotal: number;
  error: string;
  loading: boolean;
  /** Which signed-in person the list was loaded for. */
  loadedFor: string | null;
}

let state: State = {
  rows: usingSupabase ? [] : DEMO,
  verifiedTotal: usingSupabase ? 0 : DEMO.filter(a => a.status === 'verified').length,
  error: '',
  loading: false,
  loadedFor: usingSupabase ? null : 'demo',
};
const listeners = new Set<() => void>();
const setState = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  listeners.forEach(l => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

let loadSeq = 0; // only the newest load may update the list (an older, slower one is ignored)
export const reloadAccounts = (forUser = state.loadedFor ?? '') => {
  if (!usingSupabase) return;
  const seq = ++loadSeq;
  setState({ loading: true, loadedFor: forUser });
  loadAccounts().then(
    ({ open, verifiedTotal }) => seq === loadSeq && setState({ rows: open, verifiedTotal, error: '', loading: false }),
    (e: Error) => seq === loadSeq && setState({ error: e.message, loading: false }),
  );
};

/** Change one account on screen after a decision (no need to reload everything). */
export const updateAccount = (id: string, patch: Partial<AccountRecord>) => {
  const before = state.rows.find(a => a.id === id);
  const nowVerified = patch.status === 'verified' && before?.status !== 'verified';
  setState({
    // Connected: a verified account leaves this list; the Verified tab reads it from the database.
    rows: usingSupabase && nowVerified ? state.rows.filter(a => a.id !== id) : state.rows.map(a => (a.id === id ? { ...a, ...patch } : a)),
    verifiedTotal: state.verifiedTotal + (nowVerified ? 1 : 0),
  });
};

/**
 * One page of verified accounts, newest first: the last 30 days, or every match for a search.
 * Demo mode searches the sample accounts the same way.
 */
export const fetchVerified = async (search: string, offset = 0): Promise<{ rows: AccountRecord[]; hasMore: boolean }> => {
  if (usingSupabase) return searchVerified(search, offset);
  const q = search.trim().toLowerCase();
  const since = Date.now() - RECENT_DAYS * 86_400_000;
  const all = state.rows
    .filter(a => a.status === 'verified')
    .filter(a => (q ? `${a.name} ${a.email} ${a.mobile} ${a.residentNumber ?? ''}`.toLowerCase().includes(q) : Date.parse(a.verifiedAt ?? '') >= since))
    .sort((a, b) => (b.verifiedAt ?? '').localeCompare(a.verifiedAt ?? ''));
  return { rows: all.slice(offset, offset + VERIFIED_PAGE), hasMore: all.length > offset + VERIFIED_PAGE };
};

/**
 * The shared list. Loads once per signed-in staff member; Admin → Accounts reloads it when opened.
 * `userId` is the signed-in person, so a different staff member never sees the last one's list.
 * `enabled` is false for residents and guests, who never load it.
 */
export const useAccounts = (userId: string, enabled = true) => {
  const s = useSyncExternalStore(subscribe, () => state);
  useEffect(() => {
    if (enabled && usingSupabase && state.loadedFor !== userId) reloadAccounts(userId);
  }, [userId, enabled]);
  // Live updates: someone signed up or an account was checked (BarangayContext listens to the database).
  useEffect(() => {
    if (!enabled || !usingSupabase) return;
    const reload = () => reloadAccounts(userId);
    window.addEventListener('ekapitan:profiles-changed', reload);
    return () => window.removeEventListener('ekapitan:profiles-changed', reload);
  }, [userId, enabled]);
  return {
    ...s,
    waiting: s.rows.filter(a => a.status === 'pending'),
    notVerified: s.rows.filter(a => a.status === 'rejected'),
  };
};
