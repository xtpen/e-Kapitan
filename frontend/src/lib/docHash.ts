/*
 * Document verification with SHA-256 and a QR code (Chapter 3, "Document Verification").
 *
 * Connected, the database does the hashing and the checking (supabase/migrations/014). This file
 * builds the same text and hash for the demo, and the link printed in the QR code.
 *
 *   text = request id | document type | resident id | resident name | issue date (Philippine time)
 *   hash = SHA-256 of the text, as 64 hexadecimal characters
 */
import type { DocumentRequest } from '../types';

export const ISSUED: DocumentRequest['status'][] = ['approved', 'ready_for_release', 'completed'];
const STILL_PROCESSING: DocumentRequest['status'][] = ['submitted', 'under_review', 'returned'];

/** The issue date as YYYY-MM-DD in Philippine time, like the database's to_char(... 'Asia/Manila'). */
export const manilaDate = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
};

export const hashInput = (d: Pick<DocumentRequest, 'id' | 'documentType' | 'residentId' | 'residentName'>, issuedAt: string) =>
  [d.id, d.documentType, d.residentId ?? '', d.residentName ?? '', manilaDate(issuedAt)].join('|');

export async function sha256Hex(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** The hash stored when a document is issued. */
export const documentHash = (d: DocumentRequest, issuedAt: string) => sha256Hex(hashInput(d, issuedAt));

/** The link in the QR code. Scanning it with any phone camera opens the check page. */
export const verifyLink = (d: Pick<DocumentRequest, 'verificationCode' | 'documentHash'>, origin = window.location.origin) =>
  `${origin}/?verify=${encodeURIComponent(d.verificationCode)}${d.documentHash ? `&h=${d.documentHash}` : ''}`;

export interface ScannedLink {
  code: string;
  hash?: string;
}

/** The code and hash in this page's address, if it was opened from a QR code. */
export const linkFromAddress = (search = typeof window === 'undefined' ? '' : window.location.search): ScannedLink | null => {
  try {
    const p = new URLSearchParams(search);
    const code = p.get('verify')?.trim();
    if (!code || !/^[0-9A-Za-z-]{6,64}$/.test(code)) return null;
    const hash = p.get('h')?.trim().toLowerCase();
    return { code, hash: hash && /^[0-9a-f]{64}$/.test(hash) ? hash : undefined };
  } catch {
    return null;
  }
};

/** Removes ?verify and ?h from the address once read, so a refresh or sign-out doesn't repeat it. */
export const clearLinkFromAddress = () => {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('verify')) return;
  url.searchParams.delete('verify');
  url.searchParams.delete('h');
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
};

export type CheckResult = 'valid' | 'invalid' | 'not_issued';

/**
 * Demo check, the same rules as the database's verify_document:
 * still processing → not_issued; issued and the recomputed hash, the stored hash and the QR's hash
 * (when scanned) are the same → valid; anything else → invalid.
 */
export async function checkDocument(d: DocumentRequest, qrHash?: string): Promise<CheckResult> {
  if (STILL_PROCESSING.includes(d.status)) return 'not_issued';
  if (!ISSUED.includes(d.status) || !d.documentHash || !d.issuedAt) return 'invalid';
  const again = await documentHash(d, d.issuedAt);
  return again === d.documentHash && (!qrHash || qrHash.toLowerCase() === d.documentHash) ? 'valid' : 'invalid';
}
