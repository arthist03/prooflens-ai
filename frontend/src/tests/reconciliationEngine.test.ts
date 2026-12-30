import { describe, expect, it } from 'vitest';
import {
  inferCsvColumnMapping,
  mapCsvRowsToTransactions,
  normalizeMerchantName,
  parseRawCsv,
} from '../domain/csvStatementParser';
import {
  exportReconciliationToCsv,
  matchReconciliationBruteForce,
  matchReconciliationOptimized,
  normalizedLevenshteinSimilarity,
  type ReconciliationReceiptInput,
} from '../domain/reconciliationEngine';

describe('csvStatementParser & ALG-07 reconciliationEngine', () => {
  it('parses RFC-4180 CSV with Debit/Credit columns and strips POS merchant noise', () => {
    const raw = [
      'Posted Date,Description,Debit,Credit,Currency',
      '"2026-11-14","SQ *HARBOR ROASTERS #12",14.58,,USD',
      '"2026-11-15","ACME REFUND CREDIT",,54.00,USD',
    ].join('\n');

    const { headers, rows } = parseRawCsv(raw);
    const mapping = inferCsvColumnMapping(headers);
    const imported = mapCsvRowsToTransactions(rows, mapping);
    expect(imported.transactions).toHaveLength(2);
    expect(imported.transactions[0]?.amountMinorUnits).toBe(1458);
    expect(imported.transactions[0]?.normalizedMerchant).toBe('harbor roasters');
    expect(imported.transactions[1]?.amountMinorUnits).toBe(-5400);
    expect(imported.transactions[1]?.isRefund).toBe(true);
  });

  it('beats greedy traps via 1-to-1 Hungarian bipartite matching and flags ambiguous ties', () => {
    const receipts: ReconciliationReceiptInput[] = [
      {
        documentId: 'r1',
        documentName: 'r1.png',
        merchant: 'Blue Bottle Coffee',
        dateIso: '2026-11-10',
        totalMinorUnits: 1200,
        currency: 'USD',
      },
      {
        documentId: 'r2',
        documentName: 'r2.png',
        merchant: 'Metro Transit',
        dateIso: '2026-11-10',
        totalMinorUnits: 1200,
        currency: 'USD',
      },
    ];

    const parsed = parseRawCsv(
      [
        'Date,Description,Amount,Currency',
        '2026-11-10,BLUE BOTTLE CAFE,12.00,USD',
        '2026-11-10,METRO RAIL PASS,12.00,USD',
        '2026-11-11,UNEXPECTED STREAMING CHARGE,19.99,USD',
      ].join('\n'),
    );
    const { transactions } = mapCsvRowsToTransactions(
      parsed.rows,
      inferCsvColumnMapping(parsed.headers),
    );

    const opt = matchReconciliationOptimized(receipts, transactions);
    const bf = matchReconciliationBruteForce(receipts, transactions);
    expect(opt.matches).toHaveLength(2);
    expect(bf.matches).toHaveLength(2);
    expect(opt.unmatchedTransactions).toHaveLength(1);
    expect(opt.unmatchedTransactions[0]?.description).toContain('UNEXPECTED STREAMING CHARGE');

    const bottleMatch = opt.matches.find((m) => m.receipt.documentId === 'r1');
    expect(bottleMatch?.transaction.description).toContain('BLUE BOTTLE');

    // Ambiguous repeated identical transactions on the same day
    const dupeParsed = parseRawCsv(
      [
        'Date,Description,Amount,Currency',
        '2026-11-10,LOCAL CAFE,8.50,USD',
        '2026-11-10,LOCAL CAFE,8.50,USD',
      ].join('\n'),
    );
    const dupeTxs = mapCsvRowsToTransactions(
      dupeParsed.rows,
      inferCsvColumnMapping(dupeParsed.headers),
    ).transactions;
    const singleReceipt: ReconciliationReceiptInput[] = [
      {
        documentId: 'r_ambig',
        documentName: 'ambig.png',
        merchant: 'Local Cafe',
        dateIso: '2026-11-10',
        totalMinorUnits: 850,
        currency: 'USD',
      },
    ];
    const ambigRes = matchReconciliationOptimized(singleReceipt, dupeTxs);
    expect(ambigRes.matches[0]?.status).toBe('ambiguous');
  });

  it('handles refunds, currency isolation, and split-payment hints safely', () => {
    const receipt: ReconciliationReceiptInput = {
      documentId: 'r_split',
      documentName: 'hotel.png',
      merchant: 'Grand Hotel',
      dateIso: '2026-11-12',
      totalMinorUnits: 20000,
      currency: 'USD',
    };
    const parsed = parseRawCsv(
      [
        'Date,Description,Amount,Currency',
        '2026-11-12,GRAND HOTEL DEPOSIT,120.00,USD',
        '2026-11-13,GRAND HOTEL CHECKOUT,80.00,USD',
        '2026-11-12,GRAND HOTEL EUR,200.00,EUR',
      ].join('\n'),
    );
    const txs = mapCsvRowsToTransactions(parsed.rows, inferCsvColumnMapping(parsed.headers)).transactions;
    const res = matchReconciliationOptimized([receipt], txs);
    expect(res.matches).toHaveLength(0); // EUR excluded & no single $200 USD match
    expect(res.splitHints).toHaveLength(1);
    expect(res.splitHints[0]?.reason).toContain('$120.00');
  });

  it('normalizes names cleanly and neutralizes CSV injection in exported reconciliation reports', () => {
    expect(normalizeMerchantName('POS DEBIT TST* STARBUCKS #4021')).toBe('starbucks');
    expect(normalizedLevenshteinSimilarity('starbucks', 'starbuks')).toBeGreaterThan(0.8);

    const receipts: ReconciliationReceiptInput[] = [
      {
        documentId: 'r_inj',
        documentName: '=CMD().png',
        merchant: '+EvilVendor',
        dateIso: '2026-11-12',
        totalMinorUnits: 1500,
        currency: 'USD',
      },
    ];
    const parsed = parseRawCsv('Date,Description,Amount\n2026-11-12,@EvilVendor,15.00');
    const txs = mapCsvRowsToTransactions(parsed.rows, inferCsvColumnMapping(parsed.headers)).transactions;
    const res = matchReconciliationOptimized(receipts, txs);
    const csv = exportReconciliationToCsv(res);
    expect(csv).toContain("'=CMD().png");
    expect(csv).toContain("'+EvilVendor");
    expect(csv).toContain("'@EvilVendor");
  });
});
