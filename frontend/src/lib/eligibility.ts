/**
 * Household profiling and eligibility matching (thesis, Chapter 3, rule-based AI).
 *
 * A program has household rules and member rules. A household is eligible when every household
 * rule holds and, if the program has member rules, at least one active member meets all of them
 * (those members are listed, e.g. the seniors for a senior assistance program). This is a plain
 * yes/no match against what is encoded; nothing is learned or guessed.
 *
 * A rule that needs data the household doesn't have (no income bracket recorded) does not count as
 * a "no": the household goes to a "needs checking" list, so missing data never hides a family.
 * A resident with no household record (e.g. verified from an app sign-up) counts as a household of
 * one; rules that need the household record (income, 4Ps) are then unknown, so they are checked too.
 * The list is a draft for officials to verify; it is not a decision.
 */
import type { Household, Resident } from '../types';

/** Monthly household income, lowest first. Matching uses the position in this list. */
export const INCOME_BRACKETS = [
  'Below ₱10,000',
  '₱10,000 – ₱19,999',
  '₱20,000 – ₱39,999',
  '₱40,000 – ₱69,999',
  '₱70,000 and above',
] as const;
export const incomeIndex = (label: string | undefined) => INCOME_BRACKETS.indexOf((label ?? '') as (typeof INCOME_BRACKETS)[number]);

export type HouseholdRule =
  | { kind: 'income'; atMost: number } // index in INCOME_BRACKETS
  | { kind: 'fourPs' }
  | { kind: 'indigent' }
  | { kind: 'purok'; values: string[] }
  | { kind: 'size'; atLeast: number };

export type MemberRule =
  | { kind: 'age'; min?: number; max?: number }
  | { kind: 'senior' }
  | { kind: 'pwd' }
  | { kind: 'sex'; value: 'Male' | 'Female' }
  | { kind: 'voter' }
  | { kind: 'occupation'; text: string };

export interface Program {
  id: string;
  name: string;
  description: string;
  householdRules: HouseholdRule[];
  memberRules: MemberRule[];
  status: 'active' | 'closed';
  updatedAt?: string;
}

/** Full years at `on` (YYYY-MM-DD dates are read as calendar dates, not UTC instants). */
export const ageOn = (birthDate: string, on: Date = new Date()) => {
  const [y, m, d] = birthDate.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return NaN;
  let years = on.getFullYear() - y;
  if (on.getMonth() + 1 < m || (on.getMonth() + 1 === m && on.getDate() < d)) years -= 1;
  return years;
};

/** Plain words for each rule, used on the screen and in the export. */
export const describeHouseholdRule = (r: HouseholdRule) => {
  switch (r.kind) {
    case 'income':
      return r.atMost === 0 ? `Income ${INCOME_BRACKETS[0]}` : `Income ${INCOME_BRACKETS[r.atMost]} or lower`;
    case 'fourPs':
      return '4Ps beneficiary';
    case 'indigent':
      return 'Marked indigent';
    case 'purok':
      return r.values.length === 1 ? `In ${r.values[0]}` : `In ${r.values.join(' or ')}`;
    case 'size':
      return `At least ${r.atLeast} members`;
  }
};
export const describeMemberRule = (r: MemberRule) => {
  switch (r.kind) {
    case 'age':
      return r.min !== undefined && r.max !== undefined
        ? `Aged ${r.min} to ${r.max}`
        : r.min !== undefined
          ? `Aged ${r.min} or older`
          : `Aged ${r.max} or younger`;
    case 'senior':
      return 'Senior citizen';
    case 'pwd':
      return 'Person with disability';
    case 'sex':
      return r.value;
    case 'voter':
      return 'Registered voter';
    case 'occupation':
      return `Occupation includes “${r.text}”`;
  }
};

/** A member meets the rule. Seniors also count by age (60+, RA 9994) in case the flag was not ticked. */
export const memberMeets = (m: Resident, r: MemberRule, on: Date = new Date()) => {
  switch (r.kind) {
    case 'age': {
      const a = ageOn(m.birthDate, on);
      return !Number.isNaN(a) && (r.min === undefined || a >= r.min) && (r.max === undefined || a <= r.max);
    }
    case 'senior':
      return m.isSenior || ageOn(m.birthDate, on) >= 60;
    case 'pwd':
      return m.isPWD;
    case 'sex':
      return m.gender === r.value;
    case 'voter':
      return m.isVoter;
    case 'occupation':
      return !!r.text.trim() && m.occupation.toLowerCase().includes(r.text.trim().toLowerCase());
  }
};

type Check = 'yes' | 'no' | 'unknown';

const householdCheck = (r: HouseholdRule, h: Household | undefined, members: Resident[]): Check => {
  switch (r.kind) {
    case 'income': {
      const i = incomeIndex(h?.monthlyIncomeBracket);
      return i < 0 ? 'unknown' : i <= r.atMost ? 'yes' : 'no';
    }
    case 'fourPs':
      return !h ? 'unknown' : h.is4PsBeneficiary ? 'yes' : 'no';
    case 'indigent':
      return members.some((m) => m.isIndigent) ? 'yes' : 'no';
    case 'purok':
      return r.values.includes(h?.purok ?? members[0]?.purok ?? '') ? 'yes' : 'no';
    case 'size':
      return members.length >= r.atLeast ? 'yes' : 'no';
  }
};

export interface Match {
  householdId: string;
  household?: Household;
  members: Resident[];
  /** Members who meet every member rule (all members when there are none). */
  qualifying: Resident[];
  result: 'eligible' | 'check';
  /** Why: one line per rule. */
  reasons: string[];
  /** Data to record before deciding (for "check"). */
  missing: string[];
}

/** Key for a resident with no household record: they count as a household of one. */
export const SOLO_PREFIX = 'solo:';

/** Every household that is eligible or needs checking, in priority order. */
export const matchProgram = (program: Program, households: Household[], residents: Resident[], on: Date = new Date()): Match[] => {
  const byHousehold = new Map<string, Resident[]>();
  for (const r of residents) {
    if (r.status !== 'active') continue;
    const key = r.householdId || SOLO_PREFIX + r.id;
    const list = byHousehold.get(key);
    if (list) list.push(r);
    else byHousehold.set(key, [r]);
  }
  const householdById = new Map(households.map((h) => [h.id, h]));
  const out: Match[] = [];
  for (const [householdId, members] of byHousehold) {
    const household = householdById.get(householdId);
    const checks = program.householdRules.map((r) => ({ r, c: householdCheck(r, household, members) }));
    if (checks.some((x) => x.c === 'no')) continue;
    const qualifying = program.memberRules.length
      ? members.filter((m) => program.memberRules.every((r) => memberMeets(m, r, on)))
      : members;
    if (program.memberRules.length && !qualifying.length) continue;
    const name = (m: Resident) => `${m.firstName} ${m.lastName}`;
    const reasons = [
      ...checks.filter((x) => x.c === 'yes').map((x) => describeHouseholdRule(x.r)),
      ...(program.memberRules.length
        ? [`${program.memberRules.map(describeMemberRule).join(', ')}: ${qualifying.map(name).join(', ')}`]
        : []),
    ];
    const unknown = checks.some((x) => x.c === 'unknown');
    const missing = !unknown
      ? []
      : !household
        ? ['No household record']
        : household.monthlyIncomeBracket
          ? [`Income “${household.monthlyIncomeBracket}” is not one of the brackets`]
          : ['Income bracket not recorded'];
    out.push({ householdId, household, members, qualifying, result: missing.length ? 'check' : 'eligible', reasons, missing });
  }
  // Priority: lowest income first (not recorded last), then more qualifying members, then bigger households.
  const income = (m: Match) => {
    const i = incomeIndex(m.household?.monthlyIncomeBracket);
    return i < 0 ? INCOME_BRACKETS.length : i;
  };
  return out.sort(
    (a, b) =>
      income(a) - income(b) ||
      b.qualifying.length - a.qualifying.length ||
      b.members.length - a.members.length ||
      (a.household?.householdNumber ?? a.householdId).localeCompare(b.household?.householdNumber ?? b.householdId),
  );
};

/** Starting examples staff can copy (not saved until they are). */
export const SAMPLE_PROGRAMS: Omit<Program, 'id'>[] = [
  {
    name: 'Senior citizen assistance',
    description: 'Seniors in low-income households.',
    householdRules: [{ kind: 'income', atMost: 1 }],
    memberRules: [{ kind: 'senior' }],
    status: 'active',
  },
  {
    name: 'Educational assistance',
    description: 'Students aged 15 to 24 in low-income households.',
    householdRules: [{ kind: 'income', atMost: 1 }],
    memberRules: [
      { kind: 'age', min: 15, max: 24 },
      { kind: 'occupation', text: 'student' },
    ],
    status: 'active',
  },
  {
    name: 'Relief goods',
    description: 'Households with a member marked indigent.',
    householdRules: [{ kind: 'indigent' }],
    memberRules: [],
    status: 'active',
  },
];
