import { describe, expect, it } from 'vitest';
import type { IncidentReport, Official } from '../types';
import { DEFAULT_ROLE_MAP, loadScore, normalizeRole, rankOfficials, recommend, roleMatch, substituteFor, why } from './assignment';

const off = (id: string, position: string, committee: string, status: Official['status'] = 'Active (Incumbent)'): Official => ({
  id,
  name: `Hon. ${id}`,
  position,
  committee,
  contactDetails: '',
  status,
});
const captain = off('Captain', 'Barangay Captain', 'Executive / Presiding Officer');
const peace = off('Peace', 'Barangay Kagawad', 'Committee on Peace and Order');
const health = off('Health', 'Barangay Kagawad', 'Committee on Health & Sanitation');
const works = off('Works', 'Barangay Kagawad', 'Committee on Public Works');
const secretary = off('Secretary', 'Barangay Secretary', 'Records and Administration');
const former = off('Former', 'Barangay Kagawad', 'Committee on Peace and Order', 'Inactive (Former)');
const officials = [captain, peace, health, works, secretary, former];

let n = 0;
const report = (category: IncidentReport['category'], assigned?: Official, status: IncidentReport['status'] = 'assigned'): IncidentReport => ({
  id: `r${++n}`,
  referenceNumber: `INC-${n}`,
  category,
  title: '',
  description: '',
  location: '',
  purok: '',
  incidentDateTime: '',
  reporterName: '',
  reporterContact: '',
  isAnonymous: false,
  status,
  statusHistory: [],
  submittedAt: '2026-12-01T00:00:00Z',
  attachmentPaths: [],
  ...(assigned ? { assignedTo: `${assigned.name} (Kagawad)`, assignedOfficialId: assigned.id } : {}),
});

describe('roles', () => {
  it('ignore "Barangay", "Committee on", "&" and case', () => {
    expect(normalizeRole('Committee on Health & Sanitation')).toBe('health and sanitation');
    expect(normalizeRole('Barangay Captain')).toBe('captain');
  });
  it('match by committee or position', () => {
    expect(roleMatch(health, 'Sanitation & Garbage', DEFAULT_ROLE_MAP)).toBe('primary');
    expect(roleMatch(captain, 'Sanitation & Garbage', DEFAULT_ROLE_MAP)).toBe('related');
    expect(roleMatch(works, 'Sanitation & Garbage', DEFAULT_ROLE_MAP)).toBe('other');
    expect(roleMatch(secretary, 'Other Community Concern', DEFAULT_ROLE_MAP)).toBe('primary');
  });
});

describe('scores', () => {
  it('with no open reports: role decides (0.6 × role + 0.4)', () => {
    const ranked = rankOfficials('Noise Disturbance', officials, [], DEFAULT_ROLE_MAP);
    expect(ranked[0].official).toBe(peace);
    expect(ranked[0].score).toBeCloseTo(1);
    expect(ranked[1].official).toBe(captain);
    expect(ranked[1].score).toBeCloseTo(0.76);
    expect(ranked.at(-1)!.score).toBeCloseTo(0.52);
  });
  it('leaves out former and suspended officials', () => {
    expect(rankOfficials('Noise Disturbance', officials, [], DEFAULT_ROLE_MAP).map((c) => c.official)).not.toContain(former);
  });
  it('load is measured against a full caseload (10), not the busiest official', () => {
    expect(loadScore(0)).toBe(1);
    expect(loadScore(3)).toBeCloseTo(0.7);
    expect(loadScore(10)).toBe(0);
    expect(loadScore(14)).toBe(0);
    expect(loadScore(2, 4)).toBeCloseTo(0.5);
  });
  it('one open report does not hand the next one to someone who only helps', () => {
    // Peace has 1 open: 0.6 + 0.4 × 0.9 = 0.96. Captain has none: 0.36 + 0.4 = 0.76.
    const ranked = rankOfficials('Noise Disturbance', officials, [report('Noise Disturbance', peace)], DEFAULT_ROLE_MAP);
    expect(ranked[0].official).toBe(peace);
    expect(ranked[0].score).toBeCloseTo(0.96);
  });
  it('a very busy official in charge gives way to a free one who helps', () => {
    const busy = (k: number) => Array.from({ length: k }, () => report('Noise Disturbance', peace));
    // 5 open: 0.6 + 0.2 = 0.8 > 0.76. 6 open: 0.76 = 0.76, and the one with fewer open reports wins.
    expect(rankOfficials('Noise Disturbance', officials, busy(5), DEFAULT_ROLE_MAP)[0].official).toBe(peace);
    expect(rankOfficials('Noise Disturbance', officials, busy(6), DEFAULT_ROLE_MAP)[0].official).toBe(captain);
    // A barangay that counts 20 as full keeps the official in charge longer.
    expect(rankOfficials('Noise Disturbance', officials, busy(6), DEFAULT_ROLE_MAP, 20)[0].official).toBe(peace);
  });
  it('closed reports and the report itself do not count as load', () => {
    const r = report('Noise Disturbance', peace);
    const done = [report('Noise Disturbance', peace, 'resolved'), report('Noise Disturbance', peace, 'dismissed'), r];
    expect(recommend(r, officials, done, DEFAULT_ROLE_MAP)!.pick.open).toBe(0);
  });
  it('counts reports saved before migration 016 by name', () => {
    const old = { ...report('Noise Disturbance'), assignedTo: 'Hon. Peace (Kagawad)' };
    expect(rankOfficials('Noise Disturbance', officials, [old], DEFAULT_ROLE_MAP).find((c) => c.official === peace)!.open).toBe(1);
  });
});

describe('substitutes', () => {
  const away = { ...peace, status: 'On Leave (Absent)' as const };
  const list = officials.map((o) => (o === peace ? away : o));
  it('suggests the best available official when the best is on leave', () => {
    const rec = recommend(report('Noise Disturbance', undefined, 'received'), list, [], DEFAULT_ROLE_MAP)!;
    expect(rec.best.official).toBe(away);
    expect(rec.substitute!.official).toBe(captain);
    expect(rec.pick).toBe(rec.substitute);
  });
  it('no substitute when the best is in', () => {
    const rec = recommend(report('Noise Disturbance', undefined, 'received'), officials, [], DEFAULT_ROLE_MAP)!;
    expect(rec.substitute).toBeUndefined();
    expect(rec.pick.official).toBe(peace);
  });
  it('flags an open report held by someone now on leave', () => {
    const r = report('Noise Disturbance', away);
    expect(substituteFor(r, list, [r], DEFAULT_ROLE_MAP)!.substitute.official).toBe(captain);
    expect(substituteFor({ ...r, status: 'resolved' }, list, [r], DEFAULT_ROLE_MAP)).toBeNull();
    expect(substituteFor(report('Noise Disturbance', peace), officials, [], DEFAULT_ROLE_MAP)).toBeNull();
  });
  it('explains the pick in plain words', () => {
    const rec = recommend(report('Noise Disturbance', undefined, 'received'), officials, [], DEFAULT_ROLE_MAP)!;
    expect(why(rec.pick, 'Noise Disturbance')).toBe('in charge of noise disturbance reports, no open reports');
  });
});
