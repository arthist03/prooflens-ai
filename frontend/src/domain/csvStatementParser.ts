import type { CurrencyCode } from './monetary';
import { getCurrencySpec, parseMoneyToMinorUnits } from './monetary';
import { parseDateString } from './structuredExtractor';

export interface BankTransaction {
  id: string;
  rowIndex: number;
  dateIso: string | null;
  dateEpochDay: number | null;
  rawDate: string;
  description: string;
  normalizedMerchant: string;
  amountMinorUnits: number;
  currency: CurrencyCode;
  isRefund: boolean;
  reference: string;
}

export interface CsvColumnMapping {
  dateCol: number;
  descriptionCol: number;
  amountCol: number | null;
  debitCol: number | null;
  creditCol: number | null;
  currencyCol: number | null;
  referenceCol: number | null;
  defaultCurrency: CurrencyCode;
}

export interface ParsedCsvTable {
  headers: string[];
  rows: string[][];
}

export interface CsvImportResult {
  transactions: BankTransaction[];
  skippedRows: Array<{ rowIndex: number; reason: string }>;
  totalRows: number;
}

/**
 * Parse RFC-4180 CSV text handling UTF-8 BOM, quoted fields, embedded commas, and doubled quotes.
 */
export function parseRawCsv(csvText: string): ParsedCsvTable {
  const clean = csvText.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i] ?? '';
    const next = clean[i + 1] ?? '';

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c.length > 0)) records.push(currentRow);
      currentRow = [];
      currentCell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c.length > 0)) records.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }

  currentRow.push(currentCell.trim());
  if (currentRow.some((c) => c.length > 0)) {
    records.push(currentRow);
  }

  const headers = records[0] ?? [];
  const rows = records.slice(1);
  return { headers, rows };
}

export function isoDateToEpochDay(iso: string | null): number | null {
  if (!iso) return null;
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m?.[1] || !m[2] || !m[3]) return null;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Math.floor(ms / 86_400_000);
}

/**
 * Normalize merchant/bank-statement descriptions by stripping card POS noise and store numbers.
 */
export function normalizeMerchantName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\b(?:sq|tst|paypal)\s*\*|\b(?:pos|ach|debit|credit|card|purchase|upi)\b/gi, ' ')
    .replace(/#\d+/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function inferCsvColumnMapping(
  headers: string[],
  defaultCurrency: CurrencyCode = 'USD',
): CsvColumnMapping {
  const lower = headers.map((h) => h.toLowerCase().trim());
  const findIdx = (patterns: RegExp[]): number => {
    for (const p of patterns) {
      const idx = lower.findIndex((h) => p.test(h));
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const dateCol = Math.max(0, findIdx([/\bdate\b/, /posted/, /trans.*date/]));
  const descriptionCol = Math.max(
    0,
    findIdx([/merchant/, /description/, /payee/, /narration/, /memo/, /name/]),
  );
  const amountFound = findIdx([/^amount$/, /trans.*amount/, /\bamt\b/, /total/]);
  const debitFound = findIdx([/debit/, /withdrawal/, /outflow/, /spent/]);
  const creditFound = findIdx([/credit/, /deposit/, /inflow/, /refund/]);
  const currencyFound = findIdx([/currency/, /\bccy\b/]);
  const refFound = findIdx([/ref/, /\bid\b/, /check.*no/, /trace/]);

  return {
    dateCol,
    descriptionCol: descriptionCol === dateCol && headers.length > 1 ? 1 : descriptionCol,
    amountCol: amountFound !== -1 ? amountFound : debitFound === -1 ? Math.min(2, Math.max(0, headers.length - 1)) : null,
    debitCol: debitFound !== -1 ? debitFound : null,
    creditCol: creditFound !== -1 ? creditFound : null,
    currencyCol: currencyFound !== -1 ? currencyFound : null,
    referenceCol: refFound !== -1 ? refFound : null,
    defaultCurrency,
  };
}

function parseCurrencyCell(raw: string | undefined, fallback: CurrencyCode): CurrencyCode {
  if (!raw) return fallback;
  const upper = raw.trim().toUpperCase();
  if (
    upper === 'USD' ||
    upper === 'INR' ||
    upper === 'EUR' ||
    upper === 'GBP' ||
    upper === 'JPY' ||
    upper === 'CAD' ||
    upper === 'AUD' ||
    upper === 'BHD'
  ) {
    return upper;
  }
  return fallback;
}

export function mapCsvRowsToTransactions(
  rows: string[][],
  mapping: CsvColumnMapping,
): CsvImportResult {
  const transactions: BankTransaction[] = [];
  const skippedRows: Array<{ rowIndex: number; reason: string }> = [];

  rows.forEach((row, idx) => {
    const rowNum = idx + 2; // 1-indexed including header row
    const rawDate = row[mapping.dateCol] ?? '';
    const desc = (row[mapping.descriptionCol] ?? '').trim();
    const currency =
      mapping.currencyCol !== null
        ? parseCurrencyCell(row[mapping.currencyCol], mapping.defaultCurrency)
        : mapping.defaultCurrency;
    const scale = getCurrencySpec(currency).scale;

    let amountMinorUnits: number | null = null;
    if (mapping.amountCol !== null) {
      const rawAmt = row[mapping.amountCol] ?? '';
      amountMinorUnits = parseMoneyToMinorUnits(rawAmt, scale);
    } else if (mapping.debitCol !== null || mapping.creditCol !== null) {
      const debitRaw = mapping.debitCol !== null ? (row[mapping.debitCol] ?? '') : '';
      const creditRaw = mapping.creditCol !== null ? (row[mapping.creditCol] ?? '') : '';
      const debitParsed = debitRaw.trim() ? parseMoneyToMinorUnits(debitRaw, scale) : null;
      const creditParsed = creditRaw.trim() ? parseMoneyToMinorUnits(creditRaw, scale) : null;
      if (debitParsed !== null && debitParsed !== 0) {
        amountMinorUnits = Math.abs(debitParsed);
      } else if (creditParsed !== null && creditParsed !== 0) {
        // Refunds/credits represented as negative expense outflow to align with refund receipts
        amountMinorUnits = -Math.abs(creditParsed);
      }
    }

    if (amountMinorUnits === null) {
      skippedRows.push({ rowIndex: rowNum, reason: 'Invalid or missing amount cell.' });
      return;
    }

    const parsedDate = parseDateString(rawDate);
    const reference =
      mapping.referenceCol !== null ? (row[mapping.referenceCol] ?? '').trim() : '';

    transactions.push({
      id: `tx_${rowNum}`,
      rowIndex: rowNum,
      dateIso: parsedDate.iso,
      dateEpochDay: isoDateToEpochDay(parsedDate.iso),
      rawDate,
      description: desc || '(No description)',
      normalizedMerchant: normalizeMerchantName(desc),
      amountMinorUnits,
      currency,
      isRefund: amountMinorUnits < 0,
      reference,
    });
  });

  return {
    transactions,
    skippedRows,
    totalRows: rows.length,
  };
}
