/*
 * Philippine mobile numbers. People type them many ways; we accept all of these and save one form:
 *   0917 123 4567 · 0917-123-4567 · 09171234567 · (0917) 123 4567
 *   +63 917 123 4567 · +639171234567 · 63 917 123 4567 · 917 123 4567
 * → saved as 09171234567
 */

/** Turn any accepted way of writing a number into 09XXXXXXXXX. Anything else comes back with spacing removed. */
export const normalizeMobile = (value: string): string => {
  const d = value.trim().replace(/[\s\-().]/g, '');
  if (/^\+?639\d{9}$/.test(d)) return '0' + d.replace(/^\+?63/, '');
  if (/^9\d{9}$/.test(d)) return '0' + d;
  return d;
};

/** True for a Philippine mobile number written any accepted way. */
export const isMobile = (value: string): boolean => /^09\d{9}$/.test(normalizeMobile(value));
