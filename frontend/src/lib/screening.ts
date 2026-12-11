/*
 * AI Incident Screening and Prioritization (Chapter 3).
 *
 *  1. Screening: a new report is compared with recent open reports in the same category using
 *     TF-IDF cosine similarity. At or above THRESHOLD it is linked to the existing report as a
 *     possible report of the same incident. Nothing is rejected.
 *  2. Masking: done by the backend (backend/mask.ts) before the text goes to Gemini.
 *  3. Rule-based urgency: the text is matched against keyword lists the barangay can edit
 *     (urgent / high). Connected, the database does this when the report is filed (migrations/015);
 *     this file does the same for the demo and for the hotline reminder on the report form.
 *  4. AI classification: Gemini suggests the category and urgency (backend/screening.ts).
 *  5. Final urgency: the higher of the AI level and the rule-based level.
 *  6. Action: urgent reports go to the top of the staff list; ongoing emergencies show hotlines.
 *
 * The result is advisory. Staff decide what happens to every report.
 */
import type { IncidentCategory, IncidentReport, ReportUrgency } from '../types';

export const LEVELS: ReportUrgency[] = ['normal', 'high', 'urgent'];
/** The higher of two levels; a missing level counts as normal. */
export const higher = (a?: ReportUrgency | null, b?: ReportUrgency | null): ReportUrgency =>
  LEVELS[Math.max(LEVELS.indexOf(a ?? 'normal'), LEVELS.indexOf(b ?? 'normal'))];

export interface Keyword {
  phrase: string;
  level: 'urgent' | 'high';
}

/**
 * The starting lists (same as the seed in migrations/015). Urgent: someone may be in danger right
 * now. High: needs attention soon. Several Filipino forms of a word are listed because matching is
 * by whole words.
 */
export const DEFAULT_KEYWORDS: Keyword[] = [
  ...[
    'fire', 'on fire', 'sunog', 'nasusunog', 'nasunog', 'apoy',
    'drowning', 'drowned', 'nalulunod', 'nalunod',
    'unconscious', 'walang malay', 'nawalan ng malay', 'not breathing', 'hindi humihinga', 'di humihinga',
    'gun', 'baril', 'binaril', 'shooting', 'pamamaril', 'knife', 'kutsilyo', 'itak', 'sinaksak', 'stabbed', 'stabbing',
    'weapon', 'armas', 'severe bleeding', 'bleeding heavily', 'maraming dugo', 'duguan',
    'heart attack', 'atake sa puso', 'stroke', 'electrocuted', 'nakuryente', 'gas leak', 'tagas ng gas',
    'explosion', 'sumabog', 'pagsabog', 'collapsed', 'gumuho', 'landslide', 'trapped', 'naipit',
    'missing child', 'nawawalang bata', 'kidnap', 'dinukot', 'rape', 'ginahasa',
  ].map((phrase) => ({ phrase, level: 'urgent' as const })),
  ...[
    'flood', 'flooding', 'baha', 'bumabaha', 'binaha', 'rising water', 'tumataas ang tubig',
    'fight', 'fighting', 'away', 'nag aaway', 'rambol', 'suntukan', 'injured', 'injury', 'sugatan', 'nasugatan',
    'accident', 'aksidente', 'banggaan', 'nabangga', 'threat', 'threatened', 'nagbabanta', 'pagbabanta',
    'theft', 'stolen', 'nakaw', 'ninakaw', 'magnanakaw', 'robbery', 'holdap', 'snatcher',
    'dog bite', 'nakagat', 'kinagat', 'rabies', 'rabid', 'live wire', 'sparking', 'kable', 'fallen tree',
    'natumbang puno', 'nabuwal', 'open manhole', 'smoke', 'usok', 'sick', 'may sakit', 'nahimatay', 'fainted', 'dengue',
  ].map((phrase) => ({ phrase, level: 'high' as const })),
];

/** Lowercase, no accents, letters and digits only, single spaces: "Sunog!! sa Purok-2" → "sunog sa purok 2". */
export const normalizeText = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export interface RuleResult {
  level: ReportUrgency;
  matched: string[];
}

/** Step 3. Whole words only, so "fireworks" is not "fire". Urgent wins over high. */
export function ruleUrgency(text: string, keywords: Keyword[] = DEFAULT_KEYWORDS): RuleResult {
  const padded = ` ${normalizeText(text)} `;
  const hits = keywords.filter((k) => {
    const p = normalizeText(k.phrase);
    return p && padded.includes(` ${p} `);
  });
  const urgent = hits.filter((k) => k.level === 'urgent');
  if (urgent.length) return { level: 'urgent', matched: urgent.map((k) => k.phrase) };
  if (hits.length) return { level: 'high', matched: hits.map((k) => k.phrase) };
  return { level: 'normal', matched: [] };
}

/* ---------- Step 1: TF-IDF cosine similarity ---------- */

/** Below this, two reports are treated as different incidents (initial value, tuned with test reports). */
export const SIMILARITY_THRESHOLD = 0.6;
/** Only reports from the last few days can be the same incident. */
export const RELATED_WITHIN_DAYS = 7;

const STOP = new Set(
  (
    'the a an of for to and or is are was were be been it its this that there here in on at by with from about as ' +
    'i me my we our you your he she they them his her their please po pls just also very ' +
    'ang ng nang sa na mga ko ako kami kayo sila siya niya nila namin natin ito iyan yan yun yung iyon dito diyan doon ' +
    'may meron mayroon wala lang din rin pa ay si ni kay para kung kasi nga opo oo hindi di at o mag nag pag naman'
  ).split(' '),
);

export const words = (text: string) => normalizeText(text).split(' ').filter((w) => w.length > 1 && !STOP.has(w));

/** The words compared: what happened and where. */
const reportText = (r: Pick<IncidentReport, 'description' | 'location'>) => `${r.description} ${r.location}`;

/**
 * TF-IDF vectors for a set of texts, with smoothed IDF: idf(t) = ln((1 + N) / (1 + df(t))) + 1,
 * so a word shared by two of only a few reports still counts.
 */
export function tfidf(texts: string[]): Map<string, number>[] {
  const bags = texts.map(words);
  const df = new Map<string, number>();
  bags.forEach((b) => new Set(b).forEach((w) => df.set(w, (df.get(w) ?? 0) + 1)));
  const n = texts.length;
  return bags.map((b) => {
    const v = new Map<string, number>();
    b.forEach((w) => v.set(w, (v.get(w) ?? 0) + 1));
    v.forEach((tf, w) => v.set(w, tf * (Math.log((1 + n) / (1 + (df.get(w) ?? 0))) + 1)));
    return v;
  });
}

export function cosine(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0;
  a.forEach((x, w) => (dot += x * (b.get(w) ?? 0)));
  const norm = (v: Map<string, number>) => Math.sqrt([...v.values()].reduce((s, x) => s + x * x, 0));
  const d = norm(a) * norm(b);
  return d ? dot / d : 0;
}

const isOpen = (r: IncidentReport) => r.status !== 'resolved' && r.status !== 'dismissed';
const time = (v: string) => {
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? Date.now() : t;
};
/** The category staff see: the AI's suggestion only fills in when the reporter's choice is "Other". */
export const categoryOf = (r: IncidentReport): IncidentCategory =>
  r.category === 'Other Community Concern' && r.aiCategory ? r.aiCategory : r.category;

export interface Related {
  report: IncidentReport;
  similarity: number;
}

/**
 * Step 1. The most similar open report in the same category from the last few days, if it reaches
 * the threshold. IDF is computed over all the reports given, so common words count for little.
 */
export function findRelated(report: IncidentReport, all: IncidentReport[], threshold = SIMILARITY_THRESHOLD): Related | null {
  const since = time(report.submittedAt) - RELATED_WITHIN_DAYS * 86_400_000;
  const corpus = all.filter((r) => r.id !== report.id);
  const vectors = tfidf([reportText(report), ...corpus.map(reportText)]);
  let best: Related | null = null;
  corpus.forEach((r, i) => {
    const t = time(r.submittedAt);
    if (!isOpen(r) || categoryOf(r) !== categoryOf(report) || t > time(report.submittedAt) || t < since) return;
    const similarity = cosine(vectors[0], vectors[i + 1]);
    if (similarity >= threshold && (!best || similarity > best.similarity)) best = { report: r, similarity };
  });
  return best;
}

/* ---------- Flags staff see ---------- */

export function screeningFlags(r: IncidentReport, all: IncidentReport[] = []): string[] {
  const flags: string[] = [];
  if (r.isGuest) flags.push('Unverified: sent by a guest');
  const related = r.relatedReportId ? all.find((x) => x.id === r.relatedReportId) : undefined;
  if (r.relatedReportId)
    flags.push(`Possibly the same incident as ${related?.referenceNumber ?? 'another report'}${r.similarity ? ` (${Math.round(r.similarity * 100)}% alike)` : ''}`);
  if (r.aiCategory && r.aiCategory !== r.category) flags.push(`AI suggests the category ${r.aiCategory}`);
  if (r.screenedAt && !r.aiUrgency) flags.push('Checked by keywords only (AI not available)');
  return flags;
}

/** Open, most urgent first, then oldest first within a level (they have waited longest). */
export const byUrgency = (a: IncidentReport, b: IncidentReport) =>
  Number(isOpen(b)) - Number(isOpen(a)) ||
  LEVELS.indexOf(b.urgency ?? 'normal') - LEVELS.indexOf(a.urgency ?? 'normal') ||
  time(a.submittedAt) - time(b.submittedAt);
