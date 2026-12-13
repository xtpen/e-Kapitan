import { afterEach, describe, expect, it } from 'vitest';
import { checkDocument, documentHash, hashInput, linkFromAddress, manilaDate, sha256Hex, verifyLink } from './docHash';
import type { DocumentRequest } from '../types';

const doc = (over: Partial<DocumentRequest> = {}): DocumentRequest => ({
  id: '22222222-2222-2222-2222-222222222222',
  referenceNumber: 'REQ-2026-0001',
  documentType: 'barangay_clearance',
  documentTitle: 'Barangay Clearance',
  residentId: '11111111-1111-1111-1111-111111111111',
  residentName: 'Juan Dela Cruz',
  purok: 'Purok 1',
  contactNumber: '',
  purpose: 'Employment',
  status: 'approved',
  submittedAt: '2026-12-10T01:00:00Z',
  updatedAt: '2026-12-10T05:00:00Z',
  fee: 50,
  isFreeDueToExemption: false,
  processingMethod: 'pickup',
  verificationCode: 'f3bb776400054703aaab0230955ad167',
  requirementsSubmitted: [],
  ...over,
});

describe('SHA-256', () => {
  it('gives the standard test values (NIST)', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(await sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });
});

describe('what is hashed', () => {
  it('joins id, type, resident id, name and issue date with |, like the database', () => {
    // The same text Postgres built for this record in the migration test.
    expect(hashInput(doc(), '2026-12-10T14:11:31+08:00')).toBe(
      '22222222-2222-2222-2222-222222222222|barangay_clearance|11111111-1111-1111-1111-111111111111|Juan Dela Cruz|2026-12-10',
    );
  });

  it('uses the date in the Philippines, not UTC', () => {
    // 11 PM UTC on the 9th is 7 AM on the 10th in Manila.
    expect(manilaDate('2026-12-09T23:00:00Z')).toBe('2026-12-10');
  });

  it('changes completely when one letter changes', async () => {
    const a = await documentHash(doc(), '2026-12-10T09:00:00+08:00');
    const b = await documentHash(doc({ residentName: 'Juan Dela Crus' }), '2026-12-10T09:00:00+08:00');
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toBe(b);
  });
});

describe('checking a document', () => {
  const issued = async (over: Partial<DocumentRequest> = {}) => {
    const issuedAt = '2026-12-10T09:00:00+08:00';
    return doc({ ...over, issuedAt, documentHash: await documentHash(doc(over), issuedAt) });
  };

  it('is valid when the record, the stored hash and the QR hash agree', async () => {
    const d = await issued();
    expect(await checkDocument(d, d.documentHash)).toBe('valid');
    expect(await checkDocument(d)).toBe('valid'); // code typed in, no QR
  });

  it('is invalid when the QR hash is different', async () => {
    expect(await checkDocument(await issued(), 'a'.repeat(64))).toBe('invalid');
  });

  it('is invalid when the record changed after it was issued', async () => {
    const d = await issued();
    expect(await checkDocument({ ...d, residentName: 'Juana Dela Cruz' }, d.documentHash)).toBe('invalid');
  });

  it('is invalid when it was turned down, and not issued while still being processed', async () => {
    const d = await issued();
    expect(await checkDocument({ ...d, status: 'rejected' })).toBe('invalid');
    expect(await checkDocument(doc({ status: 'under_review' }))).toBe('not_issued');
  });
});

describe('the QR link', () => {
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('carries the code and the hash', () => {
    const h = 'ab'.repeat(32);
    expect(verifyLink({ verificationCode: 'abc123def', documentHash: h }, 'https://ekapitan.example')).toBe(
      `https://ekapitan.example/?verify=abc123def&h=${h}`,
    );
  });

  it('is read back from the address, ignoring a malformed hash', () => {
    const h = 'AB'.repeat(32);
    expect(linkFromAddress(`?verify=abc123def&h=${h}`)).toEqual({ code: 'abc123def', hash: h.toLowerCase() });
    expect(linkFromAddress('?verify=abc123def&h=xyz')).toEqual({ code: 'abc123def', hash: undefined });
    expect(linkFromAddress('?verify=<script>')).toBeNull();
    expect(linkFromAddress('?join=ABC123')).toBeNull();
  });
});
