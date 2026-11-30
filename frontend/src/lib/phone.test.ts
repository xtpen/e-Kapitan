import { describe, expect, it } from 'vitest';
import { isMobile, normalizeMobile } from './phone';

describe('mobile numbers', () => {
  it.each([
    '09171234567',
    '0917 123 4567',
    '0917-123-4567',
    '(0917) 123 4567',
    '+63 917 123 4567',
    '+639171234567',
    '63 917 123 4567',
    '917 123 4567',
    '  0917 123 4567  ',
  ])('accepts %s and saves it as 09171234567', input => {
    expect(isMobile(input)).toBe(true);
    expect(normalizeMobile(input)).toBe('09171234567');
  });

  it.each(['', '0917123456', '091712345678', '08171234567', '+1 917 123 4567', '0917 abc 4567', '+63 817 123 4567'])('rejects %j', input => {
    expect(isMobile(input)).toBe(false);
  });
});
