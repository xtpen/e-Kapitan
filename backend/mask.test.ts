import { describe, expect, it } from 'vitest';
import { mask } from './mask.js';

describe('mask', () => {
  it('removes Philippine mobile numbers in the usual formats', () => {
    for (const n of ['09171234567', '0917-123-4567', '0917 123 4567', '+63 917 123 4567', '639171234567', '+639171234567'])
      expect(mask(`Text me at ${n} po`)).toBe('Text me at [mobile number] po');
  });

  it('removes email addresses', () => {
    expect(mask('email ko: juan.dela-cruz+1@gmail.com salamat')).toBe('email ko: [email] salamat');
  });

  it('leaves tracking numbers, fees and dates alone', () => {
    const text = 'REQ-2026-0819 costs ₱50.00, filed on 12/10/2026';
    expect(mask(text)).toBe(text);
  });
});
