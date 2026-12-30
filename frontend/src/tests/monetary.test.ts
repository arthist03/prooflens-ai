import { describe, expect, it } from 'vitest';
import {
  detectCurrencyFromText,
  formatMinorUnits,
  parseMoneyToMinorUnits,
} from '../domain/monetary';

describe('monetary minor-unit parser and formatter', () => {
  it('parses standard US dollars without binary float drift', () => {
    expect(parseMoneyToMinorUnits('$13.25', 2)).toBe(1325);
    expect(parseMoneyToMinorUnits('1,234.56', 2)).toBe(123456);
    expect(parseMoneyToMinorUnits('(4.25)', 2)).toBe(-425);
    expect(parseMoneyToMinorUnits('-1.25', 2)).toBe(-125);
  });

  it('parses European comma-decimal formatting accurately', () => {
    expect(parseMoneyToMinorUnits('€24,50', 2)).toBe(2450);
    expect(parseMoneyToMinorUnits('1.234,56', 2)).toBe(123456);
  });

  it('respects zero-decimal JPY and 3-decimal BHD scales', () => {
    expect(parseMoneyToMinorUnits('¥1,980', 0)).toBe(1980);
    expect(formatMinorUnits(1980, 'JPY')).toBe('¥1980');
    expect(parseMoneyToMinorUnits('12.500', 3)).toBe(12500);
    expect(formatMinorUnits(12500, 'BHD')).toBe('BHD12.500');
  });

  it('detects document currency from symbols and codes without false Rs substring matches', () => {
    expect(detectCurrencyFromText('HARBOR ROASTERS CAFE Total $14.58')).toBe('USD');
    expect(detectCurrencyFromText('CGST 9% ₹288.00')).toBe('INR');
    expect(detectCurrencyFromText('Total Rs. 450.00')).toBe('INR');
    expect(detectCurrencyFromText('VAT €4,66')).toBe('EUR');
    expect(detectCurrencyFromText('JPY 1800')).toBe('JPY');
    expect(detectCurrencyFromText('Total £42.00')).toBe('GBP');
    expect(detectCurrencyFromText('Subtotal 10.00')).toBe('USD');
  });

  it('rejects malformed amounts safely and rounds sub-minor digits half-up', () => {
    expect(parseMoneyToMinorUnits('', 2)).toBeNull();
    expect(parseMoneyToMinorUnits('abc', 2)).toBeNull();
    expect(parseMoneyToMinorUnits('12..34', 2)).toBeNull();
    expect(parseMoneyToMinorUnits('12.3456', 2)).toBe(1235);
  });
});
