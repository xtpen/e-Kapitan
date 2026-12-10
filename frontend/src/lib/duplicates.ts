/*
 * Duplicate resident record detection (Chapter 3, "Duplicate Resident Record Detection").
 *
 *   S = 0.5 × name similarity + 0.3 × birth date match + 0.2 × address similarity
 *
 * Name similarity is the weighted Jaro-Winkler similarity of the last name (0.4), first name (0.4)
 * and middle name (0.2); a missing part is skipped and the other weights rescaled. A pair with
 * S ≥ 0.85 is flagged for staff to review. Nothing is merged, changed or deleted here.
 */
import type { DuplicateRecordFlag, Resident } from '../types';

export const THRESHOLD = 0.85;
const W_NAME = 0.5, W_BIRTH = 0.3, W_ADDRESS = 0.2;
const W_LAST = 0.4, W_FIRST = 0.4, W_MIDDLE = 0.2;

/* ---------- Jaro-Winkler (Jaro, 1989; Winkler, 1990) ---------- */

/** sim_j = 1/3 × (m/|s1| + m/|s2| + (m − t)/m); 0 when nothing matches. */
export function jaro(s1: string, s2: string): number {
  if (s1 === s2) return s1.length ? 1 : 0;
  if (!s1.length || !s2.length) return 0;
  const window = Math.max(0, Math.floor(Math.max(s1.length, s2.length) / 2) - 1);
  const used1 = new Array<boolean>(s1.length).fill(false);
  const used2 = new Array<boolean>(s2.length).fill(false);
  let m = 0;
  for (let i = 0; i < s1.length; i++) {
    const from = Math.max(0, i - window), to = Math.min(s2.length - 1, i + window);
    for (let j = from; j <= to; j++) {
      if (used2[j] || s1[i] !== s2[j]) continue;
      used1[i] = used2[j] = true;
      m++;
      break;
    }
  }
  if (m === 0) return 0;
  // t = half the matched characters that are out of order.
  let k = 0, outOfOrder = 0;
  for (let i = 0; i < s1.length; i++) {
    if (!used1[i]) continue;
    while (!used2[k]) k++;
    if (s1[i] !== s2[k]) outOfOrder++;
    k++;
  }
  const t = outOfOrder / 2;
  return (m / s1.length + m / s2.length + (m - t) / m) / 3;
}

/** sim_w = sim_j + l × p × (1 − sim_j), l = common prefix up to 4 characters, p = 0.1. */
export function jaroWinkler(s1: string, s2: string, p = 0.1): number {
  const j = jaro(s1, s2);
  let l = 0;
  while (l < 4 && l < s1.length && l < s2.length && s1[l] === s2[l]) l++;
  return j + l * p * (1 - j);
}

/* ---------- Normalizing ---------- */

const SUFFIX: Record<string, string> = { jr: 'jr', junior: 'jr', sr: 'sr', senior: 'sr', ii: 'ii', '2nd': 'ii', iii: 'iii', '3rd': 'iii', iv: 'iv' };
/** Short forms written on Filipino records. */
const SAME_NAME: Record<string, string> = { ma: 'maria', sto: 'santo', sta: 'santa' };

/** Lowercase, no accents or punctuation, single spaces: "Ma. Ñiña  Dela-Cruz" → "maria nina dela cruz". */
export const normalize = (s = '') =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map(w => SAME_NAME[w] ?? w)
    .join(' ');

/** Standard suffix ("Jr.", "Junior" → "jr"), or '' when none. */
export const normalizeSuffix = (s = '') => SUFFIX[normalize(s).replace(/\s/g, '')] ?? normalize(s);

/** A name part without a suffix that was typed into it ("Reyes Sr." → "reyes"). */
const namePart = (s = '') =>
  normalize(s)
    .split(' ')
    .filter(w => !(w in SUFFIX))
    .join(' ');

/** Compares two name parts. Spaces are ignored ("dela cruz" = "delacruz"), and an initial matches a name with that first letter. */
const nameSimilarity = (a: string, b: string): number | null => {
  if (!a || !b) return null; // missing: skipped
  const x = a.replace(/\s/g, ''), y = b.replace(/\s/g, '');
  if (x.length === 1 || y.length === 1) return x[0] === y[0] ? 1 : 0;
  return jaroWinkler(x, y);
};

/* ---------- The parts of the score ---------- */

/** Weighted average of last (0.4), first (0.4) and middle (0.2) name; missing parts skipped. */
export function nameScore(a: Resident, b: Resident): number {
  const parts: [number | null, number][] = [
    [nameSimilarity(namePart(a.lastName), namePart(b.lastName)), W_LAST],
    [nameSimilarity(namePart(a.firstName), namePart(b.firstName)), W_FIRST],
    [nameSimilarity(namePart(a.middleName), namePart(b.middleName)), W_MIDDLE],
  ];
  const present = parts.filter((p): p is [number, number] => p[0] !== null);
  const weight = present.reduce((s, [, w]) => s + w, 0);
  return weight ? present.reduce((s, [v, w]) => s + v * w, 0) / weight : 0;
}

/** 1 if the dates are the same, 0.5 if the day and month are swapped (a common typing mistake), else 0. */
export function birthScore(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const [ya, ma, da] = a.split('-'), [yb, mb, db] = b.split('-');
  return ya === yb && ma === db && da === mb ? 0.5 : 0;
}

/** 1 for the same household, otherwise the Jaro-Winkler similarity of the addresses. */
export function addressScore(a: Resident, b: Resident): number {
  if (a.householdId && a.householdId === b.householdId) return 1;
  const x = normalize(a.address), y = normalize(b.address);
  return x && y ? jaroWinkler(x, y) : 0;
}

export interface Match {
  /** The record it looks like. */
  other: Resident;
  /** S, from 0 to 1. */
  score: number;
  /** What matched, in plain words for staff. */
  fields: string[];
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

/** The score of one pair, with the reasons. */
export function compare(a: Resident, b: Resident): Match {
  const name = nameScore(a, b), birth = birthScore(a.birthDate, b.birthDate), address = addressScore(a, b);
  const score = W_NAME * name + W_BIRTH * birth + W_ADDRESS * address;
  const fields = [
    name === 1 ? 'Same name' : `Names look alike (${pct(name)})`,
    birth === 1 ? 'Same birthdate' : birth === 0.5 ? 'Same birthdate with day and month swapped' : 'Different birthdate',
    a.householdId && a.householdId === b.householdId ? 'Same household' : address === 1 ? 'Same address' : `Addresses look alike (${pct(address)})`,
  ];
  const sa = normalizeSuffix(a.suffix), sb = normalizeSuffix(b.suffix);
  if (sa !== sb) fields.push(`Different suffix (${a.suffix || 'none'} and ${b.suffix || 'none'})`);
  return { other: b, score, fields };
}

/** Only these pairs are compared: same birth year, or same first letter of the last name. */
const isCandidate = (a: Resident, b: Resident) =>
  a.birthDate.slice(0, 4) === b.birthDate.slice(0, 4) || namePart(a.lastName)[0] === namePart(b.lastName)[0];

/** Archived records are left out: they were merged or removed already. */
const comparable = (r: Resident) => r.status !== 'archived';

/** Records that may be the same person as `record`, best first. */
export function findDuplicates(record: Resident, others: Resident[], threshold = THRESHOLD): Match[] {
  if (!comparable(record)) return [];
  return others
    .filter(o => o.id !== record.id && comparable(o) && isCandidate(record, o))
    .map(o => compare(record, o))
    .filter(m => m.score >= threshold)
    .sort((x, y) => y.score - x.score);
}

/** Every pair in the list that may be the same person (for checking existing records). */
export function scanAll(residents: Resident[], threshold = THRESHOLD): { a: Resident; b: Resident; match: Match }[] {
  const list = residents.filter(comparable);
  // Grouped by birth year and by first letter, so not every pair is compared.
  const groups = new Map<string, Resident[]>();
  for (const r of list) {
    for (const key of [`y${r.birthDate.slice(0, 4)}`, `l${namePart(r.lastName)[0] ?? ''}`]) {
      const g = groups.get(key) ?? [];
      g.push(r);
      groups.set(key, g);
    }
  }
  const seen = new Set<string>();
  const found: { a: Resident; b: Resident; match: Match }[] = [];
  for (const g of groups.values()) {
    for (let i = 0; i < g.length; i++) {
      for (let j = i + 1; j < g.length; j++) {
        const key = pairKey(g[i].id, g[j].id);
        if (seen.has(key)) continue;
        seen.add(key);
        const match = compare(g[i], g[j]);
        if (match.score >= threshold) found.push({ a: g[i], b: g[j], match });
      }
    }
  }
  return found.sort((x, y) => y.match.score - x.match.score);
}

/** The same key for (a, b) and (b, a). */
export const pairKey = (a: string, b: string) => (a < b ? `${a}:${b}` : `${b}:${a}`);

/** Pairs already flagged, in any state, so a pair is never flagged twice. */
export const flaggedPairs = (flags: DuplicateRecordFlag[]) => new Set(flags.map(f => pairKey(f.sourceResidentId, f.matchedResidentId)));

/**
 * Which record would be archived if staff merge: the newer one (`source`); the older one is kept.
 * Records added in this session count as newest.
 */
export const orderPair = (a: Resident, b: Resident): [source: Resident, kept: Resident] =>
  (a.registeredDate || '9999') >= (b.registeredDate || '9999') ? [a, b] : [b, a];
