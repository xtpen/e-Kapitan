/**
 * AI-assisted task assignment and substitute suggestion (thesis, Chapter 3).
 *
 * For each official: Score = 0.6 × RoleScore + 0.4 × LoadScore.
 *  - RoleScore is 1.0 if the official's position or committee is a primary role for the report
 *    category, 0.6 if it is a related role, and 0.2 otherwise (Table 3.9; the barangay edits it).
 *  - LoadScore = 1 − min(open reports, C) ÷ C, where C is the caseload the barangay counts as full
 *    (initial 10). Against a fixed C, one open report does not push the official in charge below
 *    one who only helps; with C = 10 that happens at 6 more open reports.
 * The highest score is recommended. If that official is on leave, the best available official is
 * suggested as the substitute. Staff confirm or change it; nothing is assigned automatically.
 */
import type { IncidentCategory, IncidentReport, Official } from '../types';

export const ROLE_WEIGHT = 0.6;
export const LOAD_WEIGHT = 0.4;
export const ROLE_SCORE = { primary: 1, related: 0.6, other: 0.2 } as const;
/** The number of open reports the barangay counts as a full caseload (migrations/016; editable). */
export const FULL_CASELOAD = 10;
export const loadScore = (open: number, caseload = FULL_CASELOAD) => {
  const c = Math.max(1, Math.round(caseload));
  return 1 - Math.min(open, c) / c;
};

export type RoleMatch = keyof typeof ROLE_SCORE;
export interface CategoryRoles {
  primary: string[];
  related: string[];
}
export type RoleMap = Record<IncidentCategory, CategoryRoles>;

/** Table 3.9: the starting mapping (same as the migrations/016 seed). */
export const DEFAULT_ROLE_MAP: RoleMap = {
  'Noise Disturbance': { primary: ['Committee on Peace and Order'], related: ['Barangay Captain'] },
  'Neighbor Dispute': { primary: ['Barangay Captain'], related: ['Committee on Peace and Order'] },
  'Sanitation & Garbage': { primary: ['Committee on Health and Sanitation'], related: ['Barangay Captain'] },
  'Public Safety / Streetlight': { primary: ['Committee on Public Works'], related: ['Committee on Peace and Order'] },
  'Stray Animal Concern': { primary: ['Committee on Health and Sanitation'], related: ['Committee on Peace and Order'] },
  'Drainage / Flooding': { primary: ['Committee on Public Works'], related: ['Committee on Disaster Risk Reduction'] },
  'Health or Medical Concern': { primary: ['Committee on Health and Sanitation'], related: ['Barangay Captain'] },
  'Other Community Concern': { primary: ['Barangay Secretary'], related: ['Barangay Captain'] },
};

/** "Hon.", "Barangay", "Committee on", "&" and punctuation do not matter when comparing roles. */
export const normalizeRole = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\b(hon|barangay|brgy|committee on|committee|kagawad)\b\.?/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const holds = (o: Official, role: string) => {
  const r = normalizeRole(role);
  if (!r) return false;
  const position = normalizeRole(o.position);
  const committee = normalizeRole(o.committee);
  return position === r || committee === r || ` ${committee} `.includes(` ${r} `);
};

export const roleMatch = (o: Official, category: IncidentCategory, map: RoleMap): RoleMatch => {
  const roles = map[category] ?? { primary: [], related: [] };
  if (roles.primary.some((r) => holds(o, r))) return 'primary';
  if (roles.related.some((r) => holds(o, r))) return 'related';
  return 'other';
};

/** Officials who can be given a report. Former and suspended officials are left out. */
export const isCandidate = (o: Official) => o.status === 'Active (Incumbent)' || o.status === 'On Leave (Absent)';
export const isAway = (o: Official) => o.status === 'On Leave (Absent)';

/** How a report shows who handles it, e.g. "Hon. Jose P. Villanueva (Kagawad)". */
export const assigneeLabel = (o: Official) => `${o.name} (${o.position.replace(/^Barangay /, '')})`;

const OPEN: IncidentReport['status'][] = ['assigned', 'in_progress', 'hearing_scheduled'];

/** Is this report handled by this official? By id when saved (migrations/016), else by the name. */
export const handledBy = (r: IncidentReport, o: Official) =>
  r.assignedOfficialId ? r.assignedOfficialId === o.id : !!r.assignedTo && r.assignedTo.startsWith(o.name);

export const openCases = (o: Official, reports: IncidentReport[]) =>
  reports.filter((r) => OPEN.includes(r.status) && handledBy(r, o)).length;

export interface Candidate {
  official: Official;
  match: RoleMatch;
  roleScore: number;
  open: number;
  loadScore: number;
  score: number;
}

/** Every candidate, best first. Ties: fewer open reports, then the better role, then by name. */
export const rankOfficials = (
  category: IncidentCategory,
  officials: Official[],
  reports: IncidentReport[],
  map: RoleMap,
  caseload = FULL_CASELOAD,
): Candidate[] =>
  officials
    .filter(isCandidate)
    .map((official) => {
      const match = roleMatch(official, category, map);
      const roleScore = ROLE_SCORE[match];
      const n = openCases(official, reports);
      const load = loadScore(n, caseload);
      return { official, match, roleScore, open: n, loadScore: load, score: ROLE_WEIGHT * roleScore + LOAD_WEIGHT * load };
    })
    .sort(
      (a, b) =>
        // Rounded first, so 0.76 and 0.7600000001 count as a tie.
        Math.round((b.score - a.score) * 1e6) || a.open - b.open || b.roleScore - a.roleScore || a.official.name.localeCompare(b.official.name),
    );

export interface Recommendation {
  /** The highest score, even if on leave. */
  best: Candidate;
  /** The best available official when `best` is on leave. */
  substitute?: Candidate;
  /** Who to assign: the substitute when there is one. */
  pick: Candidate;
}

export const recommend = (
  report: IncidentReport,
  officials: Official[],
  reports: IncidentReport[],
  map: RoleMap,
  caseload = FULL_CASELOAD,
): Recommendation | null => {
  // The report itself is not one of anyone's open cases yet when it is being assigned.
  const ranked = rankOfficials(report.category, officials, reports.filter((r) => r.id !== report.id), map, caseload);
  const best = ranked[0];
  if (!best) return null;
  if (!isAway(best.official)) return { best, pick: best };
  const substitute = ranked.find((c) => !isAway(c.official));
  return substitute ? { best, substitute, pick: substitute } : { best, pick: best };
};

/** An open report whose official is now on leave: who should take it over. */
export const substituteFor = (
  report: IncidentReport,
  officials: Official[],
  reports: IncidentReport[],
  map: RoleMap,
  caseload = FULL_CASELOAD,
): { away: Official; substitute: Candidate } | null => {
  if (!OPEN.includes(report.status)) return null;
  const away = officials.find((o) => isAway(o) && handledBy(report, o));
  if (!away) return null;
  const substitute = rankOfficials(report.category, officials, reports.filter((r) => r.id !== report.id), map, caseload).find(
    (c) => !isAway(c.official),
  );
  return substitute ? { away, substitute } : null;
};

/** Saved with an assignment: the official chosen (none for a group like the tanod) and who was suggested. */
export interface Assignment {
  officialId?: string | null;
  recommendedId?: string | null;
}

/** Plain words for staff: why this official. */
export const why = (c: Candidate, category: IncidentCategory) =>
  [
    c.match === 'primary'
      ? `in charge of ${category.toLowerCase()} reports`
      : c.match === 'related'
        ? `helps with ${category.toLowerCase()} reports`
        : 'not in charge of this kind of report',
    c.open === 0 ? 'no open reports' : `${c.open} open report${c.open === 1 ? '' : 's'}`,
  ].join(', ');
