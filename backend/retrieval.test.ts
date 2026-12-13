import { describe, expect, it } from 'vitest';
import { buildIndex, normalizeWord, rank, retrieve, terms, THRESHOLD } from './retrieval.js';

describe('Taglish words', () => {
  it('maps Tagalog and English ways of asking to one word', () => {
    for (const w of ['magkano', 'bayad', 'price', 'fees']) expect(normalizeWord(w)).toBe('fee');
    for (const w of ['kailangan', 'dalhin', 'requirements', 'bring']) expect(normalizeWord(w)).toBe('requirement');
    expect(normalizeWord('libre')).toBe('free');
  });

  it('strips Tagalog verb prefixes and repeated syllables', () => {
    expect(normalizeWord('magreklamo')).toBe('report');
    expect(normalizeWord('magpaprint')).toBe('print');
    expect(normalizeWord('ipaprint')).toBe('print');
    expect(normalizeWord('magrereklamo')).toBe('report');
  });

  it('drops filler words and keeps plurals together', () => {
    expect(terms('Paano po ba mag-request ng clearances?')).toEqual(['request', 'clearance']);
    expect(normalizeWord('business')).toBe('business');
  });
});

describe('TF-IDF ranking', () => {
  const docs = [
    { id: 'clearance', title: 'Barangay Clearance', body: 'Fee: 50 pesos. Requirements: valid ID and cedula.' },
    { id: 'indigency', title: 'Certificate of Indigency', body: 'Free. For residents who need financial or medical assistance.' },
    { id: 'court', title: 'Booking the barangay court', body: 'Pick a day and a time on the calendar.', keywords: ['basketball', 'reserve'] },
  ];
  const index = buildIndex(docs);

  it('gives words found in every entry no weight', () => {
    // "barangay" is in two of three titles but not the indigency entry; a word in all three would be 0.
    const everywhere = buildIndex([
      { id: 'a', title: 'barangay one', body: '' },
      { id: 'b', title: 'barangay two', body: '' },
    ]);
    expect(everywhere.idf.get('barangay')).toBe(0);
  });

  it('finds the entry a Tagalog question is about', () => {
    expect(rank(index, 'magkano ang clearance?')[0].doc.id).toBe('clearance');
    expect(rank(index, 'libre ba ang indigency?')[0].doc.id).toBe('indigency');
    expect(rank(index, 'pwede magpareserve ng basketball court')[0].doc.id).toBe('court');
  });

  it('scores are cosine similarities between 0 and 1, best first', () => {
    const hits = rank(index, 'clearance requirements');
    expect(hits[0].score).toBeGreaterThan(0);
    expect(hits[0].score).toBeLessThanOrEqual(1);
    for (let i = 1; i < hits.length; i++) expect(hits[i].score).toBeLessThanOrEqual(hits[i - 1].score);
  });

  it('returns nothing for a question with no shared words', () => {
    expect(rank(index, 'what is the weather today')).toEqual([]);
    expect(retrieve(index, 'what is the weather today')).toEqual([]);
  });

  it('returns nothing when the best match is below the threshold', () => {
    const hits = rank(index, 'clearance');
    expect(retrieve(index, 'clearance', 3, hits[0].score + 0.01)).toEqual([]);
    expect(THRESHOLD).toBe(0.2);
  });

  it('keeps at most k entries, and only those close to the best one', () => {
    const found = retrieve(index, 'clearance fee court indigency', 2, 0);
    expect(found.length).toBeLessThanOrEqual(2);
    for (const h of found) expect(h.score).toBeGreaterThanOrEqual(found[0].score / 2);
  });
});
