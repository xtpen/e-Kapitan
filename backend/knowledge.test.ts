import { describe, expect, it } from 'vitest';
import { findEntries, isGreeting, localReply, promptFor, type Knowledge, type Service } from './knowledge.js';

const service = (s: Partial<Service> & Pick<Service, 'id' | 'title'>): Service => ({
  category: 'Certification',
  description: '',
  fee: 0,
  isFreeForEligible: false,
  eligibleCriteria: '',
  processingTime: 'Same day',
  requirements: [],
  ...s,
});

/** The barangay's documents as they are in Supabase (shortened). */
const k: Knowledge = {
  services: [
    service({
      id: 'clearance', title: 'Barangay Clearance', category: 'Clearance', fee: 50, isFreeForEligible: true,
      eligibleCriteria: 'first-time job seekers (RA 11261)',
      description: 'Official clearance certifying no derogatory record in the barangay. Essential for employment, postal ID and loans.',
      requirements: ['Valid Government-issued ID', 'Recent Cedula (Community Tax Certificate)', '1x1 or 2x2 ID picture'],
    }),
    service({
      id: 'business', title: 'Barangay Business Clearance', category: 'Permit', fee: 500,
      description: 'Mandatory clearance for commercial establishments, sari-sari stores, and home-based businesses.',
      requirements: ['DTI Business Name Registration', 'Lease Contract', 'Fire Safety Inspection Certificate'],
    }),
    service({
      id: 'indigency', title: 'Certificate of Indigency', category: 'Social Service', isFreeForEligible: true,
      eligibleCriteria: 'Exempt from all barangay fees by law',
      description: 'Certifies that the resident belongs to a low-income household, allowing access to government financial, medical, educational, or legal assistance.',
      requirements: ['Purok Leader endorsement', 'Any valid ID'],
    }),
    service({
      id: 'residency', title: 'Certificate of Residency', fee: 30, isFreeForEligible: true,
      eligibleCriteria: 'Free for registered indigent residents and public school students',
      description: 'Attests that the individual has been a resident of the barangay for at least 6 months.',
      requirements: ['Proof of billing', 'Valid ID showing your address in the barangay'],
    }),
  ],
  answers: [
    {
      category: 'Emergencies', question: 'What is the barangay emergency hotline?',
      answer: 'For emergencies, call the barangay hotline 0917-000-0000 any time.', keywords: ['hotline', 'emergency', 'tawag'],
    },
  ],
  courtSlots: ['4:00 PM to 6:00 PM'],
  courtClosures: [],
};

const top = (q: string, prev?: string) => findEntries(q, k, prev)[0]?.doc.title;

describe('findEntries', () => {
  it('finds the document a resident asks about, in English or Tagalog', () => {
    expect(top('What do I bring for a clearance?')).toBe('Barangay Clearance');
    expect(top('magkano ang barangay clearance')).toBe('Barangay Clearance');
    expect(top('libre ba ang indigency?')).toBe('Certificate of Indigency');
    expect(top('pano kumuha ng certificate of residency')).toBe('Certificate of Residency');
    expect(top('clearance para sa sari-sari store')).toBe('Barangay Business Clearance');
  });

  it('finds app guides and the hall hours', () => {
    expect(top('How do I report noise?')).toBe('Reporting a problem or complaint');
    expect(top('magrereklamo ako sa basura')).toBe('Reporting a problem or complaint');
    expect(top('pano magbook ng court')).toBe('Booking the barangay court');
    expect(top('anong oras bukas ang barangay hall')).toBe('Barangay hall hours and document pick-up');
    expect(top('nawala tracking number ko')).toBe('Tracking a request or report');
  });

  it('finds answers written by staff', () => {
    expect(top('ano ang hotline ng barangay')).toBe('What is the barangay emergency hotline?');
  });

  it('points to the right office for papers the barangay does not issue', () => {
    expect(top('how to get passport')).toMatch(/^Passport/);
    expect(top('nbi clearance')).toMatch(/^NBI clearance/);
  });

  it('finds nothing for questions outside what Kap knows', () => {
    expect(findEntries('what is the weather today', k)).toEqual([]);
    expect(findEntries('who is the barangay captain', k)).toEqual([]);
  });

  it('uses the previous question for a short follow-up', () => {
    expect(findEntries('magkano?', k)).toEqual([]);
    expect(top('magkano?', 'certificate of residency requirements')).toBe('Certificate of Residency');
  });

  it('passes on at most three entries', () => {
    expect(findEntries('clearance indigency residency business', k).length).toBeLessThanOrEqual(3);
  });
});

describe('what the AI model is given', () => {
  it('contains only the entries that were found, not the whole knowledge base', () => {
    const prompt = promptFor(findEntries('libre ba ang indigency?', k));
    expect(prompt).toContain('Certificate of Indigency');
    expect(prompt).not.toContain('Barangay Business Clearance');
    expect(prompt).toMatch(/Answer ONLY from the information above/);
  });
});

describe('answers without the AI model', () => {
  it('writes out the best entry in the resident language', () => {
    expect(localReply(findEntries('What do I bring for a clearance?', k), 'What do I bring for a clearance?')).toContain('**Bring:**');
    expect(localReply(findEntries('ano ang dadalhin para sa clearance', k), 'ano ang dadalhin para sa clearance')).toContain('**Dalhin:**');
  });

  it('recognizes greetings and thanks', () => {
    expect(isGreeting('Hi po')).toBe(true);
    expect(isGreeting('salamat po')).toBe(true);
    expect(isGreeting('hi, magkano clearance')).toBe(false);
  });
});
