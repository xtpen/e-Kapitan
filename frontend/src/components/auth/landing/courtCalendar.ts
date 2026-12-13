/*
 * The court previews' two-week calendar, built from today's date so the landing page never shows a
 * stale month. Starts on this week's Sunday: days before today are past, the picked day is three days
 * out, and a few days after today are fully booked.
 */

/** 0 past · 1 open · 2 fully booked · 3 picked */
export type CourtDayState = 0 | 1 | 2 | 3;
export type CourtDay = { key: string; date: number; state: CourtDayState };

/** Date locale for the app language: 'fil-PH' gives "Lunes, Dis 7", 'en-US' gives "Monday, Dec 7". */
export const dateLocale = (lang: string) => (lang === 'fil' ? 'fil-PH' : 'en-US');

/** Calendar column heads, Sunday first (Filipino: Linggo, Lunes, Martes, Miyerkules, Huwebes, Biyernes, Sabado). */
export const weekdayInitials = (lang: string) =>
  lang === 'fil' ? ['L', 'L', 'M', 'M', 'H', 'B', 'S'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const fmt = (d: Date, o: Intl.DateTimeFormatOptions, locale: string) => d.toLocaleDateString(locale, o);

/** A recent date for the other previews, e.g. daysAgo(2) → "Dec 2", so they never look stale. */
export const daysAgo = (n: number, locale = 'en-US', today = new Date()) =>
  fmt(new Date(today.getFullYear(), today.getMonth(), today.getDate() - n), { month: 'short', day: 'numeric' }, locale);

export function courtCalendar(locale = 'en-US', today = new Date()) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay());
  const todayIdx = today.getDay();
  const pickedIdx = todayIdx + 3;
  const booked = new Set([todayIdx + 1, todayIdx + 5, todayIdx + 8]);

  const dates = Array.from({ length: 14 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  const days: CourtDay[] = dates.map((d, i) => ({
    key: d.toISOString().slice(0, 10),
    date: d.getDate(),
    state: i < todayIdx ? 0 : i === pickedIdx ? 3 : booked.has(i) ? 2 : 1,
  }));

  const picked = dates[pickedIdx];

  return {
    days,
    /** The current month, e.g. "December" (leading days from last month show as past). */
    month: fmt(today, { month: 'long' }, locale),
    /** "Friday, Dec 7" */
    pickedLong: fmt(picked, { weekday: 'long', month: 'short', day: 'numeric' }, locale),
    /** "Dec 7" */
    pickedShort: fmt(picked, { month: 'short', day: 'numeric' }, locale),
  };
}
