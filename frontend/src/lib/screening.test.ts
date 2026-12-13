import { describe, expect, it } from 'vitest';
import { byUrgency, cosine, findRelated, higher, normalizeText, ruleUrgency, screeningFlags, tfidf } from './screening';
import type { IncidentReport } from '../types';

const report = (over: Partial<IncidentReport>): IncidentReport => ({
  id: 'r',
  referenceNumber: 'INC-2026-0001',
  category: 'Drainage / Flooding',
  title: 'Report',
  description: '',
  location: 'Rizal St.',
  purok: 'Purok 1',
  incidentDateTime: '2026-12-10T08:00:00Z',
  reporterName: 'Juan',
  reporterContact: '',
  isAnonymous: false,
  status: 'received',
  statusHistory: [],
  submittedAt: '2026-12-10T08:00:00Z',
  ...over,
});

describe('rule-based urgency', () => {
  it('finds urgent words in English and Filipino', () => {
    expect(ruleUrgency('May SUNOG sa likod ng bahay!!')).toEqual({ level: 'urgent', matched: ['sunog'] });
    expect(ruleUrgency('A man is not breathing near the chapel').level).toBe('urgent');
    expect(ruleUrgency('Bumabaha na sa kanto').level).toBe('high');
  });

  it('matches whole words only', () => {
    expect(ruleUrgency('Fireworks every night until 2 AM').level).toBe('normal');
    expect(ruleUrgency('Loud karaoke, hindi kami makatulog').level).toBe('normal');
  });

  it('urgent wins over high, and lists only the urgent words', () => {
    expect(ruleUrgency('Baha at may nakuryente')).toEqual({ level: 'urgent', matched: ['nakuryente'] });
  });

  it('uses the barangay’s own list when given', () => {
    expect(ruleUrgency('Wild boar loose', [{ phrase: 'wild boar', level: 'high' }]).level).toBe('high');
  });

  it('normalizes accents, case and punctuation', () => {
    expect(normalizeText('  Niño’s  ASO-kagat! ')).toBe('nino s aso kagat');
  });
});

describe('final urgency', () => {
  it('is the higher of the AI level and the keyword level', () => {
    expect(higher('high', 'urgent')).toBe('urgent');
    expect(higher('urgent', 'normal')).toBe('urgent');
    expect(higher(undefined, 'high')).toBe('high'); // AI not available: keywords only
    expect(higher(undefined, undefined)).toBe('normal');
  });
});

describe('TF-IDF cosine similarity', () => {
  it('is 1 for the same text and 0 for texts with no words in common', () => {
    const [a, b, c] = tfidf(['clogged canal on Rizal street', 'clogged canal on Rizal street', 'loud karaoke at night']);
    expect(cosine(a, b)).toBeCloseTo(1, 6);
    expect(cosine(a, c)).toBe(0);
  });
});

describe('linking reports about the same incident', () => {
  const first = report({ id: 'a', referenceNumber: 'INC-2026-0001', description: 'Clogged canal overflowing, water is entering houses', location: 'Rizal St. near the chapel', submittedAt: '2026-12-10T08:00:00Z' });
  const other = report({ id: 'b', referenceNumber: 'INC-2026-0002', description: 'Garbage not collected for a week', location: 'Mabini St.', category: 'Sanitation & Garbage', submittedAt: '2026-12-10T09:00:00Z' });
  const again = report({ id: 'c', referenceNumber: 'INC-2026-0003', description: 'The canal is clogged and overflowing, water entering our houses', location: 'Rizal St. near chapel', submittedAt: '2026-12-10T10:00:00Z' });

  it('links a new report to a similar open one in the same category', () => {
    const found = findRelated(again, [first, other, again]);
    expect(found?.report.id).toBe('a');
    expect(found!.similarity).toBeGreaterThanOrEqual(0.6);
  });

  it('does not link to closed reports, other categories or old reports', () => {
    expect(findRelated(again, [{ ...first, status: 'resolved' }, again])).toBeNull();
    expect(findRelated(again, [{ ...first, category: 'Public Safety / Streetlight' }, again])).toBeNull();
    expect(findRelated(again, [{ ...first, submittedAt: '2026-11-20T08:00:00Z' }, again])).toBeNull();
  });

  it('does not link different problems', () => {
    const different = report({ id: 'd', description: 'Drainage cover missing, someone could fall in', location: 'Purok 5 basketball court' });
    expect(findRelated(different, [first, different])).toBeNull();
  });

  it('shows the link and other flags to staff', () => {
    const r = { ...again, relatedReportId: 'a', similarity: 0.71, isGuest: true, screenedAt: '2026-12-10T10:01:00Z' };
    expect(screeningFlags(r, [first, r])).toEqual([
      'Unverified: sent by a guest',
      'Possibly the same incident as INC-2026-0001 (71% alike)',
      'Checked by keywords only (AI not available)',
    ]);
  });
});

describe('order on the staff list', () => {
  it('puts open urgent reports first, oldest first within a level', () => {
    const list = [
      report({ id: 'n', urgency: 'normal', submittedAt: '2026-12-10T07:00:00Z' }),
      report({ id: 'u2', urgency: 'urgent', submittedAt: '2026-12-10T09:00:00Z' }),
      report({ id: 'done', urgency: 'urgent', status: 'resolved' }),
      report({ id: 'h', urgency: 'high' }),
      report({ id: 'u1', urgency: 'urgent', submittedAt: '2026-12-10T08:00:00Z' }),
    ];
    expect(list.sort(byUrgency).map(r => r.id)).toEqual(['u1', 'u2', 'h', 'n', 'done']);
  });
});

describe('the starting word lists', () => {
  it('are the same in the app and in migrations/015', async () => {
    const { readFileSync } = await import('node:fs');
    const { DEFAULT_KEYWORDS } = await import('./screening');
    const sql = readFileSync(`${process.cwd()}/../supabase/migrations/015_report_screening.sql`, 'utf8');
    const seed = (level: string) => {
      const block = sql.split(`select p, '${level}' from unnest(array[`)[1].split(']) p')[0];
      return [...block.matchAll(/'([^']+)'/g)].map(m => m[1]);
    };
    expect(seed('urgent')).toEqual(DEFAULT_KEYWORDS.filter(k => k.level === 'urgent').map(k => k.phrase));
    expect(seed('high')).toEqual(DEFAULT_KEYWORDS.filter(k => k.level === 'high').map(k => k.phrase));
  });
});
