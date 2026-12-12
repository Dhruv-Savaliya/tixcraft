import { describe, expect, it } from 'vitest';
import { formatInr } from '@/lib/format';

describe('formatInr', () => {
  it('formats integer paise as exact rupees', () => {
    expect(formatInr(50000)).toBe('₹500.00');
    expect(formatInr(100050)).toBe('₹1,000.50');
    expect(formatInr(0)).toBe('₹0.00');
  });
});
