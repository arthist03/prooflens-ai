import type { BankTransaction } from './csvStatementParser';
import { isoDateToEpochDay, normalizeMerchantName } from './csvStatementParser';
import { formatCsvCell, minorUnitsToExactDecimalString } from './exportFormatter';
import type { ExtractedDocument } from './extractionSchema';
import { formatMinorUnits, type CurrencyCode } from './monetary';

export interface ReconciliationReceiptInput {
  documentId: string;
  documentName: string;
  merchant: string;
  dateIso: string | null;
  totalMinorUnits: number;
  currency: CurrencyCode;
}

export interface ReconciliationOptions {
  dateWindowDays?: number;
  amountToleranceMinorUnits?: number;
  topKCandidates?: number;
  ambiguityMargin?: number;
}

export interface CandidateMatchScore {
  receiptId: string;
  transactionId: string;
  score: number; // [0..1]
  amountDiffMinorUnits: number;
  dateDiffDays: number | null;
  merchantSimilarity: number;
  reasons: string[];
}

export type MatchStatus = 'matched' | 'ambiguous' | 'manual_confirmed';

export interface ReconciliationMatch {
  matchId: string;
  receipt: ReconciliationReceiptInput;
  transaction: BankTransaction;
  status: MatchStatus;
  confidence: number;
  amountDiffMinorUnits: number;
  dateDiffDays: number | null;
  merchantSimilarity: number;
  reasons: string[];
  alternatives: CandidateMatchScore[];
}

export interface SplitPaymentHint {
  receipt: ReconciliationReceiptInput;
  transactions: [BankTransaction, BankTransaction];
  reason: string;
}

export interface ReconciliationResult {
  algorithm: 'indexed_bipartite' | 'brute_force';
  matches: ReconciliationMatch[];
  unmatchedReceipts: ReconciliationReceiptInput[];
  unmatchedTransactions: BankTransaction[];
  splitHints: SplitPaymentHint[];
  runtimeMs: number;
}

export function extractedDocToReceiptInput(
  doc: ExtractedDocument,
  documentName: string,
): ReconciliationReceiptInput | null {
  if (doc.totalMinorUnits.value === null) return null;
  return {
    documentId: doc.documentId,
    documentName,
    merchant: doc.merchant.value ?? documentName,
    dateIso: doc.date.value,
    totalMinorUnits: doc.totalMinorUnits.value,
    currency: doc.currency,
  };
}

/**
 * Space-optimized O(min(M, N)) Dynamic Programming Levenshtein similarity normalized to [0..1].
 */
export function normalizedLevenshteinSimilarity(aRaw: string, bRaw: string): number {
  const a = aRaw.trim();
  const b = bRaw.trim();
  if (!a || !b) return 0;
  if (a === b) return 1;

  const s = a.length <= b.length ? a : b;
  const t = a.length <= b.length ? b : a;
  let prev = new Array<number>(s.length + 1);
  let curr = new Array<number>(s.length + 1);

  for (let i = 0; i <= s.length; i++) prev[i] = i;

  for (let j = 1; j <= t.length; j++) {
    curr[0] = j;
    const tj = t[j - 1];
    for (let i = 1; i <= s.length; i++) {
      const cost = s[i - 1] === tj ? 0 : 1;
      curr[i] = Math.min(
        (curr[i - 1] ?? 0) + 1,
        (prev[i] ?? 0) + 1,
        (prev[i - 1] ?? 0) + cost,
      );
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }

  const dist = prev[s.length] ?? Math.max(a.length, b.length);
  return Math.max(0, 1 - dist / Math.max(a.length, b.length));
}

export function merchantSimilarityScore(receiptMerchantRaw: string, txNormMerchant: string): number {
  const rNorm = normalizeMerchantName(receiptMerchantRaw);
  const tNorm = txNormMerchant.trim();
  if (!rNorm || !tNorm) return 0;
  if (rNorm === tNorm) return 1;
  if (rNorm.includes(tNorm) || tNorm.includes(rNorm)) return 0.9;

  const rTokens = new Set(rNorm.split(' ').filter((w) => w.length >= 2));
  const tTokens = new Set(tNorm.split(' ').filter((w) => w.length >= 2));
  let inter = 0;
  for (const tok of rTokens) {
    if (tTokens.has(tok)) inter++;
  }
  const union = rTokens.size + tTokens.size - inter;
  const jaccard = union > 0 ? inter / union : 0;
  const lev = normalizedLevenshteinSimilarity(rNorm, tNorm);
  return Number(Math.max(jaccard, lev).toFixed(3));
}

/**
 * Reusable fixed-capacity Min-Heap keeping top-K highest-scoring candidates in O(log K) per push.
 */
class TopKMinHeap<T extends { score: number }> {
  private readonly heap: T[] = [];
  private readonly maxSize: number;

  constructor(maxSize: number) {
    this.maxSize = Math.max(1, maxSize);
  }

  push(item: T): void {
    if (this.heap.length < this.maxSize) {
      this.heap.push(item);
      this.bubbleUp(this.heap.length - 1);
      return;
    }
    const root = this.heap[0];
    if (root && item.score > root.score) {
      this.heap[0] = item;
      this.sinkDown(0);
    }
  }

  toSortedDescending(): T[] {
    return [...this.heap].sort((a, b) => b.score - a.score);
  }

  private bubbleUp(idx: number): void {
    let i = idx;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if ((this.heap[i]?.score ?? 0) >= (this.heap[parent]?.score ?? 0)) break;
      [this.heap[i], this.heap[parent]] = [this.heap[parent]!, this.heap[i]!];
      i = parent;
    }
  }

  private sinkDown(idx: number): void {
    let i = idx;
    const len = this.heap.length;
    while (true) {
      const left = i * 2 + 1;
      const right = left + 1;
      let smallest = i;
      if (left < len && (this.heap[left]?.score ?? 0) < (this.heap[smallest]?.score ?? 0)) {
        smallest = left;
      }
      if (right < len && (this.heap[right]?.score ?? 0) < (this.heap[smallest]?.score ?? 0)) {
        smallest = right;
      }
      if (smallest === i) break;
      [this.heap[i], this.heap[smallest]] = [this.heap[smallest]!, this.heap[i]!];
      i = smallest;
    }
  }
}

export function scoreCandidatePair(
  receipt: ReconciliationReceiptInput,
  tx: BankTransaction,
  windowDays: number,
  amountTolerance: number,
): CandidateMatchScore | null {
  if (receipt.currency !== tx.currency) return null;

  // Match sign compatibility: refunds pair with negative bank outflows (or matching sign)
  const receiptAbs = Math.abs(receipt.totalMinorUnits);
  const txAbs = Math.abs(tx.amountMinorUnits);
  const sameSign =
    (receipt.totalMinorUnits >= 0 && tx.amountMinorUnits >= 0) ||
    (receipt.totalMinorUnits < 0 && tx.amountMinorUnits < 0);
  if (!sameSign) return null;

  const amountDiff = Math.abs(receiptAbs - txAbs);
  if (amountDiff > amountTolerance) return null;

  const rDay = isoDateToEpochDay(receipt.dateIso);
  let dateDiff: number | null = null;
  if (rDay !== null && tx.dateEpochDay !== null) {
    dateDiff = Math.abs(rDay - tx.dateEpochDay);
    if (dateDiff > windowDays) return null;
  }

  const amountScore =
    amountDiff === 0 ? 1 : Math.max(0, 1 - amountDiff / Math.max(1, amountTolerance + 1));
  const dateScore =
    dateDiff === null ? 0.55 : Math.max(0, 1 - dateDiff / (windowDays + 1));
  const merchScore = merchantSimilarityScore(receipt.merchant, tx.normalizedMerchant);

  const score = Number((0.5 * amountScore + 0.3 * dateScore + 0.2 * merchScore).toFixed(4));
  const reasons: string[] = [];
  if (amountDiff === 0) {
    reasons.push(`Exact amount (${formatMinorUnits(receipt.totalMinorUnits, receipt.currency)})`);
  } else {
    reasons.push(
      `Amount within ${formatMinorUnits(amountDiff, receipt.currency)} tolerance`,
    );
  }
  if (dateDiff === 0) {
    reasons.push('Same date');
  } else if (dateDiff !== null) {
    reasons.push(`${dateDiff} day(s) apart`);
  } else {
    reasons.push('Date missing on one side');
  }
  reasons.push(`Merchant similarity ${Math.round(merchScore * 100)}%`);

  return {
    receiptId: receipt.documentId,
    transactionId: tx.id,
    score,
    amountDiffMinorUnits: amountDiff,
    dateDiffDays: dateDiff,
    merchantSimilarity: merchScore,
    reasons,
  };
}

/**
 * Maximum-Weight Bipartite Assignment via classic Hungarian / Kuhn-Munkres O(V^3)
 * maximizing sum of weights across candidate edges (non-edges blocked via forbidden weight).
 */
function hungarianMaxWeight(weights: number[][]): number[] {
  const n = weights.length;
  const m = weights[0]?.length ?? 0;
  if (n === 0 || m === 0) return [];
  const size = Math.max(n, m);
  const INF = 1e9;
  // Convert to minimization of (maxWeight - weight) padded to square matrix [size x size]
  let maxVal = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) {
      const w = weights[i]?.[j] ?? -1;
      if (w > maxVal) maxVal = w;
    }
  }
  const FORBIDDEN_COST = maxVal + 1e5;

  const cost: number[][] = Array.from({ length: size + 1 }, () =>
    new Array<number>(size + 1).fill(FORBIDDEN_COST),
  );
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const w = weights[i - 1]?.[j - 1] ?? -1;
      cost[i]![j] = w >= 0 ? maxVal - w : FORBIDDEN_COST;
    }
  }

  const u = new Array<number>(size + 1).fill(0);
  const v = new Array<number>(size + 1).fill(0);
  const p = new Array<number>(size + 1).fill(0);
  const way = new Array<number>(size + 1).fill(0);

  for (let i = 1; i <= size; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array<number>(size + 1).fill(INF);
    const used = new Array<boolean>(size + 1).fill(false);

    do {
      used[j0] = true;
      const i0 = p[j0] ?? 0;
      let delta = INF;
      let j1 = 0;
      for (let j = 1; j <= size; j++) {
        if (!used[j]) {
          const cur = (cost[i0]?.[j] ?? FORBIDDEN_COST) - (u[i0] ?? 0) - (v[j] ?? 0);
          if (cur < (minv[j] ?? INF)) {
            minv[j] = cur;
            way[j] = j0;
          }
          if ((minv[j] ?? INF) < delta) {
            delta = minv[j] ?? INF;
            j1 = j;
          }
        }
      }
      for (let j = 0; j <= size; j++) {
        if (used[j]) {
          u[p[j] ?? 0] = (u[p[j] ?? 0] ?? 0) + delta;
          v[j] = (v[j] ?? 0) - delta;
        } else {
          minv[j] = (minv[j] ?? INF) - delta;
        }
      }
      j0 = j1;
    } while ((p[j0] ?? 0) !== 0);

    do {
      const j1 = way[j0] ?? 0;
      p[j0] = p[j1] ?? 0;
      j0 = j1;
    } while (j0 !== 0);
  }

  const assignment = new Array<number>(n).fill(-1);
  for (let j = 1; j <= size; j++) {
    const row = (p[j] ?? 0) - 1;
    const col = j - 1;
    if (row >= 0 && row < n && col >= 0 && col < m && (weights[row]?.[col] ?? -1) >= 0) {
      assignment[row] = col;
    }
  }
  return assignment;
}

function lowerBoundByDay(sorted: BankTransaction[], targetDay: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const d = sorted[mid]?.dateEpochDay ?? Number.NEGATIVE_INFINITY;
    if (d < targetDay) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo;
}

function detectSplitPaymentHints(
  unmatchedReceipts: ReconciliationReceiptInput[],
  unmatchedTxs: BankTransaction[],
  windowDays: number,
): SplitPaymentHint[] {
  const hints: SplitPaymentHint[] = [];
  const txByCurrency = new Map<CurrencyCode, BankTransaction[]>();
  for (const tx of unmatchedTxs) {
    const arr = txByCurrency.get(tx.currency) ?? [];
    arr.push(tx);
    txByCurrency.set(tx.currency, arr);
  }

  for (const r of unmatchedReceipts) {
    if (r.totalMinorUnits <= 0) continue;
    const pool = txByCurrency.get(r.currency) ?? [];
    const rDay = isoDateToEpochDay(r.dateIso);
    const eligible = pool.filter((tx) => {
      if (tx.amountMinorUnits <= 0 || tx.amountMinorUnits >= r.totalMinorUnits) return false;
      if (rDay !== null && tx.dateEpochDay !== null) {
        return Math.abs(rDay - tx.dateEpochDay) <= windowDays;
      }
      return true;
    });

    // Two-sum over eligible subset O(E)
    const seen = new Map<number, BankTransaction>();
    for (const tx of eligible) {
      const complement = r.totalMinorUnits - tx.amountMinorUnits;
      const partner = seen.get(complement);
      if (partner) {
        hints.push({
          receipt: r,
          transactions: [partner, tx],
          reason: `Transactions #${partner.rowIndex} (${formatMinorUnits(partner.amountMinorUnits, r.currency)}) and #${tx.rowIndex} (${formatMinorUnits(tx.amountMinorUnits, r.currency)}) sum to ${formatMinorUnits(r.totalMinorUnits, r.currency)}.`,
        });
        break;
      }
      seen.set(tx.amountMinorUnits, tx);
    }
  }

  return hints;
}

/**
 * Reference Baseline: Brute-force O(R * T) pairwise scoring + greedy matching.
 */
export function matchReconciliationBruteForce(
  receipts: ReconciliationReceiptInput[],
  transactions: BankTransaction[],
  options: ReconciliationOptions = {},
): ReconciliationResult {
  const t0 = performance.now();
  const windowDays = options.dateWindowDays ?? 5;
  const amountTol = options.amountToleranceMinorUnits ?? 0;
  const ambiguityMargin = options.ambiguityMargin ?? 0.05;

  const edges: CandidateMatchScore[] = [];
  const candidatesByReceipt = new Map<string, CandidateMatchScore[]>();

  for (const r of receipts) {
    const rCands: CandidateMatchScore[] = [];
    for (const tx of transactions) {
      const scored = scoreCandidatePair(r, tx, windowDays, amountTol);
      if (scored) {
        edges.push(scored);
        rCands.push(scored);
      }
    }
    rCands.sort((a, b) => b.score - a.score);
    candidatesByReceipt.set(r.documentId, rCands);
  }

  edges.sort((a, b) => b.score - a.score);

  const usedReceipts = new Set<string>();
  const usedTxs = new Set<string>();
  const receiptMap = new Map(receipts.map((r) => [r.documentId, r]));
  const txMap = new Map(transactions.map((tx) => [tx.id, tx]));
  const matches: ReconciliationMatch[] = [];

  for (const edge of edges) {
    if (usedReceipts.has(edge.receiptId) || usedTxs.has(edge.transactionId)) continue;
    usedReceipts.add(edge.receiptId);
    usedTxs.add(edge.transactionId);

    const receipt = receiptMap.get(edge.receiptId)!;
    const tx = txMap.get(edge.transactionId)!;
    const alts = (candidatesByReceipt.get(edge.receiptId) ?? []).slice(0, 5);
    const runnerUp = alts.find((c) => c.transactionId !== edge.transactionId);
    const isAmbiguous =
      runnerUp !== undefined && Math.abs(edge.score - runnerUp.score) <= ambiguityMargin;

    matches.push({
      matchId: `match_${edge.receiptId}_${edge.transactionId}`,
      receipt,
      transaction: tx,
      status: isAmbiguous ? 'ambiguous' : 'matched',
      confidence: edge.score,
      amountDiffMinorUnits: edge.amountDiffMinorUnits,
      dateDiffDays: edge.dateDiffDays,
      merchantSimilarity: edge.merchantSimilarity,
      reasons: edge.reasons,
      alternatives: alts,
    });
  }

  const unmatchedReceipts = receipts.filter((r) => !usedReceipts.has(r.documentId));
  const unmatchedTransactions = transactions.filter((tx) => !usedTxs.has(tx.id));
  const splitHints = detectSplitPaymentHints(unmatchedReceipts, unmatchedTransactions, windowDays);

  return {
    algorithm: 'brute_force',
    matches,
    unmatchedReceipts,
    unmatchedTransactions,
    splitHints,
    runtimeMs: Number((performance.now() - t0).toFixed(3)),
  };
}

/**
 * Optimized Algorithm (ALG-07):
 * Hash-Map Amount Buckets (when tolerance=0) + Sorted Date Binary Search Window +
 * Min-Heap Top-K Filtering + Connected-Component Hungarian Maximum-Weight Bipartite Matching.
 */
export function matchReconciliationOptimized(
  receipts: ReconciliationReceiptInput[],
  transactions: BankTransaction[],
  options: ReconciliationOptions = {},
): ReconciliationResult {
  const t0 = performance.now();
  const windowDays = options.dateWindowDays ?? 5;
  const amountTol = options.amountToleranceMinorUnits ?? 0;
  const topK = options.topKCandidates ?? 5;
  const ambiguityMargin = options.ambiguityMargin ?? 0.05;

  // 1. Index transactions by Currency -> (Exact Amount Map + Date-Sorted List)
  const exactBucketByCurrency = new Map<CurrencyCode, Map<number, BankTransaction[]>>();
  const dateSortedByCurrency = new Map<CurrencyCode, BankTransaction[]>();
  const undatedByCurrency = new Map<CurrencyCode, BankTransaction[]>();

  for (const tx of transactions) {
    let amtMap = exactBucketByCurrency.get(tx.currency);
    if (!amtMap) {
      amtMap = new Map<number, BankTransaction[]>();
      exactBucketByCurrency.set(tx.currency, amtMap);
    }
    const bucket = amtMap.get(tx.amountMinorUnits) ?? [];
    bucket.push(tx);
    amtMap.set(tx.amountMinorUnits, bucket);

    if (tx.dateEpochDay !== null) {
      const sorted = dateSortedByCurrency.get(tx.currency) ?? [];
      sorted.push(tx);
      dateSortedByCurrency.set(tx.currency, sorted);
    } else {
      const undated = undatedByCurrency.get(tx.currency) ?? [];
      undated.push(tx);
      undatedByCurrency.set(tx.currency, undated);
    }
  }

  for (const arr of dateSortedByCurrency.values()) {
    arr.sort((a, b) => (a.dateEpochDay ?? 0) - (b.dateEpochDay ?? 0));
  }

  // 2. Candidate generation per receipt via Hash Bucket (O(1)) or Binary Search Date Window (O(log T + K))
  const candidatesByReceipt = new Map<string, CandidateMatchScore[]>();
  const involvedTxIds = new Set<string>();
  const txMap = new Map(transactions.map((tx) => [tx.id, tx]));

  for (const r of receipts) {
    const heap = new TopKMinHeap<CandidateMatchScore>(topK);
    const rDay = isoDateToEpochDay(r.dateIso);

    if (amountTol === 0) {
      const amtMap = exactBucketByCurrency.get(r.currency);
      const bucket = amtMap?.get(r.totalMinorUnits) ?? [];
      for (const tx of bucket) {
        const scored = scoreCandidatePair(r, tx, windowDays, 0);
        if (scored) heap.push(scored);
      }
    } else if (rDay !== null) {
      const sorted = dateSortedByCurrency.get(r.currency) ?? [];
      const start = lowerBoundByDay(sorted, rDay - windowDays);
      for (let i = start; i < sorted.length; i++) {
        const tx = sorted[i]!;
        if ((tx.dateEpochDay ?? 0) > rDay + windowDays) break;
        const scored = scoreCandidatePair(r, tx, windowDays, amountTol);
        if (scored) heap.push(scored);
      }
      for (const tx of undatedByCurrency.get(r.currency) ?? []) {
        const scored = scoreCandidatePair(r, tx, windowDays, amountTol);
        if (scored) heap.push(scored);
      }
    } else {
      for (const tx of dateSortedByCurrency.get(r.currency) ?? []) {
        const scored = scoreCandidatePair(r, tx, windowDays, amountTol);
        if (scored) heap.push(scored);
      }
      for (const tx of undatedByCurrency.get(r.currency) ?? []) {
        const scored = scoreCandidatePair(r, tx, windowDays, amountTol);
        if (scored) heap.push(scored);
      }
    }

    const topCands = heap.toSortedDescending();
    if (topCands.length > 0) {
      candidatesByReceipt.set(r.documentId, topCands);
      for (const c of topCands) {
        involvedTxIds.add(c.transactionId);
      }
    }
  }

  // 3. Connected-component decomposition + Exact 1-to-1 Hungarian Assignment
  const activeReceipts = receipts.filter((r) => candidatesByReceipt.has(r.documentId));
  const activeTxList = Array.from(involvedTxIds).map((id) => txMap.get(id)!);
  const receiptToIdx = new Map(activeReceipts.map((r, i) => [r.documentId, i]));
  const txToIdx = new Map(activeTxList.map((tx, j) => [tx.id, j]));

  const txToReceipts = Array.from({ length: activeTxList.length }, () => [] as number[]);
  activeReceipts.forEach((r, rIdx) => {
    for (const c of candidatesByReceipt.get(r.documentId) ?? []) {
      const tIdx = txToIdx.get(c.transactionId);
      if (tIdx !== undefined) txToReceipts[tIdx]?.push(rIdx);
    }
  });

  const visitedR = new Array<boolean>(activeReceipts.length).fill(false);
  const usedReceipts = new Set<string>();
  const usedTxs = new Set<string>();
  const matches: ReconciliationMatch[] = [];

  for (let startR = 0; startR < activeReceipts.length; startR++) {
    if (visitedR[startR]) continue;
    const compR: number[] = [];
    const compTSet = new Set<number>();
    const queue = [startR];
    let qHead = 0;
    visitedR[startR] = true;

    while (qHead < queue.length) {
      const rIdx = queue[qHead++]!;
      compR.push(rIdx);
      const r = activeReceipts[rIdx]!;
      for (const c of candidatesByReceipt.get(r.documentId) ?? []) {
        const tIdx = txToIdx.get(c.transactionId);
        if (tIdx !== undefined && !compTSet.has(tIdx)) {
          compTSet.add(tIdx);
          for (const nextR of txToReceipts[tIdx] ?? []) {
            if (!visitedR[nextR]) {
              visitedR[nextR] = true;
              queue.push(nextR);
            }
          }
        }
      }
    }

    const compT = Array.from(compTSet);
    const localTMap = new Map(compT.map((globalT, localJ) => [activeTxList[globalT]!.id, localJ]));

    // Build bipartite weight matrix [compR.length x compT.length]
    const weights: number[][] = compR.map((globalR) => {
      const row = new Array<number>(compT.length).fill(-1);
      const r = activeReceipts[globalR]!;
      for (const c of candidatesByReceipt.get(r.documentId) ?? []) {
        const j = localTMap.get(c.transactionId);
        if (j !== undefined) {
          row[j] = Math.round(c.score * 10000);
        }
      }
      return row;
    });

    const assign =
      compR.length <= 80 && compT.length <= 80
        ? hungarianMaxWeight(weights)
        : compR.map((_, rowIdx) => {
            // Large component safety fallback (still 1-to-1)
            const r = activeReceipts[compR[rowIdx]!]!;
            const cands = candidatesByReceipt.get(r.documentId) ?? [];
            const firstFree = cands.find((c) => !usedTxs.has(c.transactionId));
            return firstFree ? (localTMap.get(firstFree.transactionId) ?? -1) : -1;
          });

    compR.forEach((globalR, localI) => {
      const localJ = assign[localI] ?? -1;
      if (localJ < 0 || localJ >= compT.length) return;
      const r = activeReceipts[globalR]!;
      const tx = activeTxList[compT[localJ]!]!;
      if (usedTxs.has(tx.id)) return;

      const cands = candidatesByReceipt.get(r.documentId) ?? [];
      const chosen = cands.find((c) => c.transactionId === tx.id);
      if (!chosen) return;

      usedReceipts.add(r.documentId);
      usedTxs.add(tx.id);

      const runnerUp = cands.find((c) => c.transactionId !== tx.id);
      const isAmbiguous =
        runnerUp !== undefined && Math.abs(chosen.score - runnerUp.score) <= ambiguityMargin;

      matches.push({
        matchId: `match_${r.documentId}_${tx.id}`,
        receipt: r,
        transaction: tx,
        status: isAmbiguous ? 'ambiguous' : 'matched',
        confidence: chosen.score,
        amountDiffMinorUnits: chosen.amountDiffMinorUnits,
        dateDiffDays: chosen.dateDiffDays,
        merchantSimilarity: chosen.merchantSimilarity,
        reasons: chosen.reasons,
        alternatives: cands,
      });
    });

    void receiptToIdx;
  }

  const unmatchedReceipts = receipts.filter((r) => !usedReceipts.has(r.documentId));
  const unmatchedTransactions = transactions.filter((tx) => !usedTxs.has(tx.id));
  const splitHints = detectSplitPaymentHints(unmatchedReceipts, unmatchedTransactions, windowDays);

  return {
    algorithm: 'indexed_bipartite',
    matches,
    unmatchedReceipts,
    unmatchedTransactions,
    splitHints,
    runtimeMs: Number((performance.now() - t0).toFixed(3)),
  };
}

export function exportReconciliationToCsv(result: ReconciliationResult): string {
  const headers = [
    'Match Status',
    'Confidence',
    'Receipt File',
    'Receipt Merchant',
    'Receipt Date',
    'Receipt Total',
    'Bank Row #',
    'Bank Date',
    'Bank Description',
    'Bank Amount',
    'Currency',
    'Explanation',
  ];
  const lines = [headers.map((h) => formatCsvCell(h, false)).join(',')];

  for (const m of result.matches) {
    const ccy = m.receipt.currency;
    lines.push(
      [
        formatCsvCell(m.status, false),
        formatCsvCell(`${Math.round(m.confidence * 100)}%`, false),
        formatCsvCell(m.receipt.documentName, true),
        formatCsvCell(m.receipt.merchant, true),
        formatCsvCell(m.receipt.dateIso ?? '', true),
        formatCsvCell(minorUnitsToExactDecimalString(m.receipt.totalMinorUnits, ccy), false),
        formatCsvCell(m.transaction.rowIndex, false),
        formatCsvCell(m.transaction.dateIso ?? m.transaction.rawDate, true),
        formatCsvCell(m.transaction.description, true),
        formatCsvCell(minorUnitsToExactDecimalString(m.transaction.amountMinorUnits, ccy), false),
        formatCsvCell(ccy, false),
        formatCsvCell(m.reasons.join(' | '), true),
      ].join(','),
    );
  }

  for (const tx of result.unmatchedTransactions) {
    lines.push(
      [
        formatCsvCell('unmatched_transaction', false),
        formatCsvCell('0%', false),
        '',
        '',
        '',
        '',
        formatCsvCell(tx.rowIndex, false),
        formatCsvCell(tx.dateIso ?? tx.rawDate, true),
        formatCsvCell(tx.description, true),
        formatCsvCell(minorUnitsToExactDecimalString(tx.amountMinorUnits, tx.currency), false),
        formatCsvCell(tx.currency, false),
        formatCsvCell('No matching receipt in session', false),
      ].join(','),
    );
  }

  return lines.join('\r\n');
}
