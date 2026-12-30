export type CurrencyCode = 'USD' | 'INR' | 'EUR' | 'GBP' | 'JPY' | 'CAD' | 'AUD' | 'BHD';

export interface CurrencySpec {
  code: CurrencyCode;
  symbol: string;
  scale: 0 | 2 | 3;
}

export const CURRENCY_SPECS: Record<CurrencyCode, CurrencySpec> = {
  USD: { code: 'USD', symbol: '$', scale: 2 },
  INR: { code: 'INR', symbol: '₹', scale: 2 },
  EUR: { code: 'EUR', symbol: '€', scale: 2 },
  GBP: { code: 'GBP', symbol: '£', scale: 2 },
  JPY: { code: 'JPY', symbol: '¥', scale: 0 },
  CAD: { code: 'CAD', symbol: 'CA$', scale: 2 },
  AUD: { code: 'AUD', symbol: 'A$', scale: 2 },
  BHD: { code: 'BHD', symbol: 'BHD', scale: 3 },
};

export function getCurrencySpec(code: CurrencyCode): CurrencySpec {
  return CURRENCY_SPECS[code];
}

/**
 * Parse a raw formatted number string (supporting US 1,234.56, EU 1.234,56, and -/(42.80) negatives)
 * into exact integer minor units without binary floating-point drift.
 */
export function parseMoneyToMinorUnits(raw: string, scale: 0 | 2 | 3): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const isParenNegative = /^\(.*\)$/.test(trimmed);
  const hasMinus = trimmed.startsWith('-') || trimmed.includes(' -') || isParenNegative;

  // Strip currency codes, symbols, spaces, and parentheses, keeping digits, commas, and dots.
  const numericOnly = trimmed.replace(/[^0-9.,]/g, '');
  if (!numericOnly || !/\d/.test(numericOnly)) return null;

  const lastDot = numericOnly.lastIndexOf('.');
  const lastComma = numericOnly.lastIndexOf(',');

  let decimalSep: '.' | ',' | null = null;
  if (lastDot !== -1 && lastComma !== -1) {
    decimalSep = lastDot > lastComma ? '.' : ',';
  } else if (lastComma !== -1) {
    const afterComma = numericOnly.length - lastComma - 1;
    // Treat comma as decimal separator when 1..3 digits follow and scale > 0 (e.g., 12,50 or 1.234,56)
    decimalSep = scale > 0 && afterComma >= 1 && afterComma <= Math.max(2, scale) && !/,\d{3},\d{3}/.test(numericOnly)
      ? ','
      : null;
  } else if (lastDot !== -1) {
    const afterDot = numericOnly.length - lastDot - 1;
    decimalSep = scale === 0 && afterDot === 3 ? null : '.';
  }

  let wholeStr = numericOnly;
  let fracStr = '';
  if (decimalSep) {
    const idx = numericOnly.lastIndexOf(decimalSep);
    wholeStr = numericOnly.slice(0, idx);
    fracStr = numericOnly.slice(idx + 1);
  }

  const wholeDigits = wholeStr.replace(/[.,]/g, '') || '0';
  const fracDigits = fracStr.replace(/[.,]/g, '');

  if (!/^\d+$/.test(wholeDigits) || (fracDigits && !/^\d+$/.test(fracDigits))) {
    return null;
  }
  if (fracDigits.length === 0 && (/\.\./.test(numericOnly) || /,,/.test(numericOnly))) {
    return null;
  }
  if (/\.\./.test(numericOnly) || /,,/.test(numericOnly)) {
    return null;
  }

  const wholeNum = Number.parseInt(wholeDigits, 10);
  if (!Number.isSafeInteger(wholeNum)) return null;

  const factor = 10 ** scale;
  let minor = wholeNum * factor;

  if (scale > 0 && fracDigits.length > 0) {
    const padded = fracDigits.padEnd(scale, '0');
    const mainFrac = Number.parseInt(padded.slice(0, scale), 10);
    const nextDigit = padded.length > scale ? Number.parseInt(padded[scale] ?? '0', 10) : 0;
    minor += mainFrac + (nextDigit >= 5 ? 1 : 0);
  }

  return hasMinus && minor !== 0 ? -minor : minor;
}

export function formatMinorUnits(minorUnits: number | null, currency: CurrencyCode, withSymbol = true): string {
  if (minorUnits === null) return '';
  const spec = getCurrencySpec(currency);
  const sign = minorUnits < 0 ? '-' : '';
  const abs = Math.abs(minorUnits);
  const factor = 10 ** spec.scale;
  const whole = Math.floor(abs / factor);
  const frac = spec.scale > 0 ? `.${String(abs % factor).padStart(spec.scale, '0')}` : '';
  const formattedNumber = `${whole}${frac}`;
  return withSymbol ? `${sign}${spec.symbol}${formattedNumber}` : `${sign}${formattedNumber}`;
}

export function detectCurrencyFromText(text: string): CurrencyCode {
  if (/\bINR\b|₹|\bRs\.?(?=\s*\d)/i.test(text)) return 'INR';
  if (/\bEUR\b|€/i.test(text)) return 'EUR';
  if (/\bGBP\b|£/i.test(text)) return 'GBP';
  if (/\bJPY\b|¥/i.test(text)) return 'JPY';
  if (/\bBHD\b/i.test(text)) return 'BHD';
  if (/\bCAD\b|CA\$/i.test(text)) return 'CAD';
  if (/\bAUD\b|A\$/i.test(text)) return 'AUD';
  return 'USD';
}
