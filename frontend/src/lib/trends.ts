/**
 * Decision-support trends (thesis, Chapter 1 scope item 7 and Table 1.1): peak office hours,
 * monthly service trends, processing times, staff workload, complaint trends and seasonal
 * patterns. Everything is counted from recorded transactions; nothing is predicted. With little
 * data the numbers are thin, which the page says plainly (Delimitations, item 7).
 */
import type { Appointment, DocumentRequest, IncidentCategory, IncidentReport } from '../types';
import { dateTimeValue } from '../components/ui/format';

const DAY = 86_400_000;

export interface Range {
  start: number | null;
  end: number | null;
}
const inRange = (t: number, r: Range) => t > 0 && (r.start === null || t >= r.start) && (r.end === null || t < r.end);

export const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/* ---------- Monthly trend ---------- */

export interface MonthPoint {
  key: string; // "2026-09"
  label: string; // "Sep 2026"
  documents: number;
  reports: number;
}
const monthKey = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const monthLabel = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
};

/** One point per month in the range (no gaps), at most the last 24 months. */
export const monthly = (docs: DocumentRequest[], reports: IncidentReport[], range: Range, now = Date.now()): MonthPoint[] => {
  const d = docs.map((x) => dateTimeValue(x.submittedAt)).filter((t) => inRange(t, range));
  const r = reports.map((x) => dateTimeValue(x.submittedAt)).filter((t) => inRange(t, range));
  const all = [...d, ...r];
  if (!all.length) return [];
  const first = new Date(range.start ?? Math.min(...all));
  const last = new Date(Math.min(range.end !== null ? range.end - 1 : now, Math.max(now, ...all)));
  const keys: string[] = [];
  for (let y = first.getFullYear(), m = first.getMonth(); y < last.getFullYear() || (y === last.getFullYear() && m <= last.getMonth()); m === 11 ? ((m = 0), y++) : m++)
    keys.push(`${y}-${String(m + 1).padStart(2, '0')}`);
  const count = (ts: number[]) => {
    const c = new Map<string, number>();
    for (const t of ts) c.set(monthKey(t), (c.get(monthKey(t)) ?? 0) + 1);
    return c;
  };
  const cd = count(d);
  const cr = count(r);
  // The current month isn't over: say so, or its smaller count reads as a drop.
  const current = monthKey(now);
  return keys.slice(-24).map((key) => ({ key, label: monthLabel(key) + (key === current ? ' (so far)' : ''), documents: cd.get(key) ?? 0, reports: cr.get(key) ?? 0 }));
};

/* ---------- Peak office hours ---------- */

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;

/** Start of a hall visit: its date plus the first time in "09:00 AM - 10:00 AM". */
export const visitTime = (a: Appointment) => {
  const m = a.timeSlot.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!m) return 0;
  const h = (Number(m[1]) % 12) + (m[3].toUpperCase() === 'PM' ? 12 : 0);
  return dateTimeValue(`${a.date} ${String(h).padStart(2, '0')}:${m[2]}`);
};

export interface HallHours {
  byHour: { label: string; value: number }[];
  byDay: { label: string; value: number }[];
  total: number;
  busiestHour: string | null;
  busiestDay: string | null;
}

/**
 * When people come to the hall: booked hall visits (not cancelled) and document pickups (the
 * time staff marked them picked up). Online requests are left out: they arrive at any hour and
 * don't need a person at the counter.
 */
export const hallHours = (appointments: Appointment[], docs: DocumentRequest[], range: Range): HallHours => {
  const times = [
    ...appointments.filter((a) => a.status !== 'cancelled').map(visitTime),
    ...docs.filter((d) => d.status === 'completed' && d.completedAt).map((d) => dateTimeValue(d.completedAt!)),
  ].filter((t) => inRange(t, range));
  const hours = new Map<number, number>();
  const days = new Array(7).fill(0);
  for (const t of times) {
    const d = new Date(t);
    hours.set(d.getHours(), (hours.get(d.getHours()) ?? 0) + 1);
    days[(d.getDay() + 6) % 7] += 1;
  }
  const lo = Math.min(8, ...hours.keys());
  const hi = Math.max(17, ...hours.keys());
  const byHour = Array.from({ length: hi - lo + 1 }, (_, i) => ({ label: hourLabel(lo + i), value: hours.get(lo + i) ?? 0 }));
  const shownDays = days[6] ? 7 : days[5] ? 6 : 5; // weekends only when someone came
  const byDay = WEEKDAYS.slice(0, shownDays).map((label, i) => ({ label, value: days[i] }));
  const top = <T extends { label: string; value: number }>(xs: T[]) => {
    const best = xs.reduce<T | null>((a, b) => (b.value > (a?.value ?? 0) ? b : a), null);
    return best ? best.label : null;
  };
  return { byHour, byDay, total: times.length, busiestHour: top(byHour), busiestDay: top(byDay) };
};

/* ---------- Processing time ---------- */

export interface ProcessingRow {
  label: string;
  /** Requests that reached approval in the range. */
  count: number;
  /** Median days from request to approval. */
  median: number;
}

/** When a request was approved: issuedAt (set by the database), else its last update once ready. */
const approvedAt = (d: DocumentRequest) =>
  d.issuedAt ? dateTimeValue(d.issuedAt) : ['ready_for_release', 'completed'].includes(d.status) ? dateTimeValue(d.updatedAt) : 0;

export const processingTimes = (docs: DocumentRequest[], range: Range): { rows: ProcessingRow[]; overall: number | null } => {
  const by = new Map<string, number[]>();
  const all: number[] = [];
  for (const d of docs) {
    const from = dateTimeValue(d.submittedAt);
    const to = approvedAt(d);
    if (!to || !inRange(from, range) || to < from) continue;
    const days = (to - from) / DAY;
    if (days > 120) continue; // a stale record, not a processing time
    by.set(d.documentTitle, [...(by.get(d.documentTitle) ?? []), days]);
    all.push(days);
  }
  const rows = [...by.entries()]
    .map(([label, xs]) => ({ label, count: xs.length, median: median(xs)! }))
    .sort((a, b) => b.median - a.median || b.count - a.count);
  return { rows, overall: median(all) };
};

/* ---------- Staff workload ---------- */

export interface WorkloadRow {
  name: string;
  documents: number;
  reports: number;
  /** Reports given to them that are still open (now, whatever the range). */
  open: number;
  resolved: number;
  /** Median days from report to resolved. */
  medianDays: number | null;
}
const OPEN = ['received', 'assigned', 'in_progress', 'hearing_scheduled'];

export const workload = (docs: DocumentRequest[], reports: IncidentReport[], range: Range): WorkloadRow[] => {
  const rows = new Map<string, WorkloadRow & { days: number[] }>();
  // "Elena Ramos" and "Elena Ramos (Records)" are one person: group without the bracketed role,
  // and show the fuller label.
  const row = (name: string) => {
    const label = name.trim();
    const key = label.replace(/\s*\([^)]*\)\s*$/, '').toLowerCase();
    const x = rows.get(key);
    if (x) {
      if (label.length > x.name.length) x.name = label;
      return x;
    }
    const made = { name: label, documents: 0, reports: 0, open: 0, resolved: 0, medianDays: null, days: [] as number[] };
    rows.set(key, made);
    return made;
  };
  for (const d of docs) if (d.assignedStaffName && inRange(dateTimeValue(d.submittedAt), range)) row(d.assignedStaffName).documents += 1;
  for (const r of reports) {
    if (!r.assignedTo) continue;
    if (OPEN.includes(r.status) && r.status !== 'received') row(r.assignedTo).open += 1;
    const from = dateTimeValue(r.submittedAt);
    if (!inRange(from, range)) continue;
    const x = row(r.assignedTo);
    x.reports += 1;
    if (r.status === 'resolved') {
      x.resolved += 1;
      const done = [...r.statusHistory].reverse().find((h) => h.status === 'resolved');
      const to = done ? dateTimeValue(done.updatedAt) : 0;
      if (to >= from && to > 0) x.days.push((to - from) / DAY);
    }
  }
  return [...rows.values()]
    .filter((x) => x.documents || x.reports || x.open)
    .map(({ days, ...x }) => ({ ...x, medianDays: median(days) }))
    .sort((a, b) => b.open - a.open || b.documents + b.reports - (a.documents + a.reports) || a.name.localeCompare(b.name));
};

/* ---------- Complaint trends ---------- */

export interface ConcernRow {
  category: IncidentCategory;
  count: number;
  /** Same length of time just before the range (null when the range is "all records"). */
  before: number | null;
  rising: boolean;
}

/** Rising: at least 3 more than before and at least half again as many (or 3+ from none). */
export const isRising = (now: number, before: number) => now - before >= 3 && (before === 0 || now >= before * 1.5);

export const concernTrends = (reports: IncidentReport[], range: Range): ConcernRow[] => {
  const prev: Range | null = range.start !== null && range.end !== null ? { start: range.start - (range.end - range.start), end: range.start } : null;
  const by = new Map<IncidentCategory, { count: number; before: number }>();
  for (const r of reports) {
    const t = dateTimeValue(r.submittedAt);
    const x = by.get(r.category) ?? { count: 0, before: 0 };
    if (inRange(t, range)) x.count += 1;
    else if (prev && inRange(t, prev)) x.before += 1;
    by.set(r.category, x);
  }
  return [...by.entries()]
    .filter(([, x]) => x.count || x.before)
    .map(([category, x]) => ({ category, count: x.count, before: prev ? x.before : null, rising: !!prev && isRising(x.count, x.before) }))
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));
};

/* ---------- Seasonal pattern ---------- */

/** PAGASA's usual rainy season in Luzon: June to November. */
export const RAINY_MONTHS = [5, 6, 7, 8, 9, 10];

export interface SeasonRow {
  category: IncidentCategory;
  /** Average reports per month in each season. */
  rainy: number;
  dry: number;
}

/**
 * Reports per month in the rainy season against the dry season, per concern. Needs at least a
 * year of records so both seasons are covered; otherwise null (too early to say).
 */
export const seasonal = (reports: IncidentReport[]): SeasonRow[] | null => {
  const ts = reports.map((r) => dateTimeValue(r.submittedAt)).filter((t) => t > 0);
  if (!ts.length || Math.max(...ts) - Math.min(...ts) < 365 * DAY) return null;
  // Every calendar month from the first record to the last, quiet months included.
  let rainyMonths = 0;
  let dryMonths = 0;
  const first = new Date(Math.min(...ts));
  const last = new Date(Math.max(...ts));
  for (let y = first.getFullYear(), m = first.getMonth(); y < last.getFullYear() || (y === last.getFullYear() && m <= last.getMonth()); m === 11 ? ((m = 0), y++) : m++) {
    if (RAINY_MONTHS.includes(m)) rainyMonths += 1;
    else dryMonths += 1;
  }
  const by = new Map<IncidentCategory, { rainy: number; dry: number }>();
  for (const r of reports) {
    const t = dateTimeValue(r.submittedAt);
    if (!t) continue;
    const x = by.get(r.category) ?? { rainy: 0, dry: 0 };
    if (RAINY_MONTHS.includes(new Date(t).getMonth())) x.rainy += 1;
    else x.dry += 1;
    by.set(r.category, x);
  }
  const avg = (n: number, m: number) => (m ? Math.round((n / m) * 10) / 10 : 0);
  return [...by.entries()]
    .map(([category, x]) => ({ category, rainy: avg(x.rainy, rainyMonths), dry: avg(x.dry, dryMonths) }))
    .sort((a, b) => b.rainy - b.dry - (a.rainy - a.dry));
};
