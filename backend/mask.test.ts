import { describe, expect, it } from 'vitest';
import { mask } from './mask.js';

describe('mask', () => {
  it('removes Philippine mobile numbers in the usual formats', () => {
    for (const n of ['09171234567', '0917-123-4567', '0917 123 4567', '+63 917 123 4567', '639171234567', '+639171234567'])
      expect(mask(`Text me at ${n} po`)).toBe('Text me at [mobile number] po');
  });

  it('removes mobile numbers however they are grouped', () => {
    for (const n of ['0917 1234 567', '0917-1234-567', '(0917) 123-4567', '0917.123.4567', '+63-917-123-4567', '+63 (917) 123 4567'])
      expect(mask(`cp ko ${n}`)).toBe('cp ko [mobile number]');
  });

  it('removes a mobile number typed right after a tracking number', () => {
    expect(mask('REQ-2026-0819 09171234567')).toBe('REQ-2026-0819 [mobile number]');
  });

  it('leaves long numbers that are not mobile numbers alone', () => {
    for (const n of ['1234-5678-9012', '(02) 8642-1111', '0281234567'])
      expect(mask(`no. ${n}`)).toBe(`no. ${n}`);
  });

  it('removes email addresses', () => {
    expect(mask('email ko: juan.dela-cruz+1@gmail.com salamat')).toBe('email ko: [email] salamat');
  });

  it('leaves tracking numbers, fees and dates alone', () => {
    const text = 'REQ-2026-0819 costs ₱50.00, filed on 12/10/2026';
    expect(mask(text)).toBe(text);
  });
});
