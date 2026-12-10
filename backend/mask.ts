/*
 * Text that leaves the system for an outside AI service (Google Gemini) is masked first:
 * mobile numbers and email addresses are replaced. Names typed freely inside a sentence can't be
 * found reliably, so residents are also reminded not to type personal details.
 */

/** Philippine mobile numbers: 09171234567, 0917-123-4567, +63 917 123 4567, 639171234567. */
const MOBILE = /(?<!\d)(?:\+?63|0)[\s-]?9\d{2}[\s-]?\d{3}[\s-]?\d{4}(?!\d)/g;
const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu;

export function mask(text: string): string {
  return text.replace(EMAIL, '[email]').replace(MOBILE, '[mobile number]');
}
