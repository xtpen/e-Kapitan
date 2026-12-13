/*
 * Text that leaves the system for an outside AI service (Google Gemini) is masked first:
 * mobile numbers and email addresses are replaced. Names typed freely inside a sentence can't be
 * found reliably, so residents are also reminded not to type personal details.
 * Used by Ask Kap now, and by incident screening when it sends report text to the AI model.
 */

/**
 * A run of 10 to 13 digits, with up to two spaces, dashes, dots or brackets between them, so any
 * grouping is caught ("0917 1234 567", "(0917) 123-4567"). Whether it's a mobile number is
 * decided by its digits, not by how it was typed.
 */
const DIGIT_RUN = /(?<![\p{N}])\+?\(?\p{N}(?:[\s.\-()]{0,2}\p{N}){9,12}(?![\p{N}])/gu;
/** Philippine mobile numbers once separators are removed: 09XXXXXXXXX or 639XXXXXXXXX. */
const PH_MOBILE = /^(?:09\d{9}|639\d{9})$/;
const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu;

export function mask(text: string): string {
  return text
    .replace(EMAIL, '[email]')
    .replace(DIGIT_RUN, run => (PH_MOBILE.test(run.replace(/\D/g, '')) ? '[mobile number]' : run));
}
