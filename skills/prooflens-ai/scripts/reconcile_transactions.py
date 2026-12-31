#!/usr/bin/env python3
"""
ProofLens AI — 1-to-1 Bank Statement CSV Transaction Reconciliation Engine.
Pairs audited receipts against bank/card CSVs using:
  - Normalized merchant cleaning (strips SQ *, TST*, PAYPAL *, POS, ACH prefixes)
  - Amount-bucket Hash Maps & Sorted Date Binary Search windows
  - Dynamic Programming Levenshtein + Token Jaccard similarity
  - Top-K Min-Heap candidate selection (flagging close ties as 'ambiguous')
  - Connected-Component Hungarian Maximum-Weight Bipartite Assignment (strict 1-to-1)
  - Unmatched bank transaction & Two-Sum split payment detection
"""

from __future__ import annotations

import argparse
import csv
import heapq
import json
import re
from bisect import bisect_left
from collections import deque
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path
from typing import Any

from audit_receipts import CURRENCY_SCALE, fmt_currency, parse_decimal_amount


def normalize_merchant(raw: str) -> str:
    cleaned = re.sub(
        r"\b(?:sq|tst|paypal)\s*\*|\b(?:pos|ach|debit|credit|card|purchase|upi)\b",
        " ",
        raw.lower(),
    )
    cleaned = re.sub(r"#\d+", " ", cleaned)
    cleaned = re.sub(r"[^a-z0-9\s]", " ", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def parse_iso_day(raw: str | None) -> tuple[str | None, int | None]:
    if not raw:
        return None, None
    s = raw.strip()
    m_iso = re.search(r"\b(20\d{2}|19\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b", s)
    if m_iso:
        y, mo, d = int(m_iso.group(1)), int(m_iso.group(2)), int(m_iso.group(3))
        try:
            dt = date(y, mo, d)
            return dt.isoformat(), dt.toordinal()
        except ValueError:
            return None, None
    for fmt in ("%b %d, %Y", "%b %d %Y", "%B %d, %Y", "%d/%m/%Y", "%m/%d/%Y", "%d-%m-%Y", "%m-%d-%Y"):
        try:
            dt = datetime.strptime(s, fmt).date()
            return dt.isoformat(), dt.toordinal()
        except ValueError:
            continue
    return None, None


def levenshtein_similarity(a_raw: str, b_raw: str) -> float:
    a, b = a_raw.strip(), b_raw.strip()
    if not a or not b:
        return 0.0
    if a == b:
        return 1.0
    s, t = (a, b) if len(a) <= len(b) else (b, a)
    prev = list(range(len(s) + 1))
    for j, ch_t in enumerate(t, start=1):
        curr = [j]
        for i, ch_s in enumerate(s, start=1):
            cost = 0 if ch_s == ch_t else 1
            curr.append(min(curr[i - 1] + 1, prev[i] + 1, prev[i - 1] + cost))
        prev = curr
    dist = prev[-1]
    return max(0.0, 1.0 - dist / max(len(a), len(b)))


def merchant_similarity(r_merchant: str, tx_norm: str) -> float:
    r_norm = normalize_merchant(r_merchant)
    t_norm = tx_norm.strip()
    if not r_norm or not t_norm:
        return 0.0
    if r_norm == t_norm:
        return 1.0
    if r_norm in t_norm or t_norm in r_norm:
        return 0.90
    r_toks = {w for w in r_norm.split() if len(w) >= 2}
    t_toks = {w for w in t_norm.split() if len(w) >= 2}
    union = len(r_toks | t_toks)
    jaccard = len(r_toks & t_toks) / union if union else 0.0
    return round(max(jaccard, levenshtein_similarity(r_norm, t_norm)), 3)


def infer_csv_columns(headers: list[str]) -> dict[str, int | None]:
    lower = [h.lower().strip() for h in headers]

    def find(patterns: list[str]) -> int | None:
        for pat in patterns:
            for idx, h in enumerate(lower):
                if re.search(pat, h):
                    return idx
        return None

    date_col = find([r"\bdate\b", r"posted", r"trans.*date"]) or 0
    desc_col = find([r"merchant", r"description", r"payee", r"narration", r"memo", r"name"])
    if desc_col is None or desc_col == date_col:
        desc_col = 1 if len(headers) > 1 else 0
    amt_col = find([r"^amount$", r"trans.*amount", r"\bamt\b", r"total"])
    debit_col = find([r"debit", r"withdrawal", r"outflow", r"spent"])
    credit_col = find([r"credit", r"deposit", r"inflow", r"refund"])
    ccy_col = find([r"currency", r"\bccy\b"])
    if amt_col is None and debit_col is None and len(headers) > 2:
        amt_col = 2
    return {
        "date": date_col,
        "description": desc_col,
        "amount": amt_col,
        "debit": debit_col,
        "credit": credit_col,
        "currency": ccy_col,
    }


def load_bank_csv(csv_path: Path, default_currency: str = "USD") -> tuple[list[dict[str, Any]], int]:
    text = csv_path.read_text(encoding="utf-8-sig")
    rows = list(csv.reader(text.splitlines()))
    if len(rows) < 2:
        return [], 0
    headers = [h.strip() for h in rows[0]]
    cols = infer_csv_columns(headers)
    txs: list[dict[str, Any]] = []
    skipped = 0

    for row_idx, row in enumerate(rows[1:], start=2):
        if not any(cell.strip() for cell in row):
            continue
        raw_ccy = row[cols["currency"]].strip().upper() if cols["currency"] is not None and cols["currency"] < len(row) else default_currency
        ccy = raw_ccy if raw_ccy in CURRENCY_SCALE else default_currency
        _, scale = CURRENCY_SCALE[ccy]

        amt: Decimal | None = None
        if cols["amount"] is not None and cols["amount"] < len(row):
            amt = parse_decimal_amount(row[cols["amount"]], scale)
        else:
            d_raw = row[cols["debit"]] if cols["debit"] is not None and cols["debit"] < len(row) else ""
            c_raw = row[cols["credit"]] if cols["credit"] is not None and cols["credit"] < len(row) else ""
            d_val = parse_decimal_amount(d_raw, scale)
            c_val = parse_decimal_amount(c_raw, scale)
            if d_val is not None and d_val != 0:
                amt = abs(d_val)
            elif c_val is not None and c_val != 0:
                amt = -abs(c_val)

        if amt is None:
            skipped += 1
            continue

        raw_date = row[cols["date"]] if cols["date"] is not None and cols["date"] < len(row) else ""
        date_iso, epoch_day = parse_iso_day(raw_date)
        desc = row[cols["description"]].strip() if cols["description"] is not None and cols["description"] < len(row) else ""
        txs.append(
            {
                "id": f"tx_{row_idx}",
                "row_index": row_idx,
                "date_iso": date_iso,
                "epoch_day": epoch_day,
                "raw_date": raw_date.strip(),
                "description": desc or "(No description)",
                "normalized_merchant": normalize_merchant(desc),
                "amount": amt,
                "currency": ccy,
                "is_refund": amt < 0,
            }
        )
    return txs, skipped


def hungarian_max_weight(weights: list[list[int]]) -> list[int]:
    n = len(weights)
    m = len(weights[0]) if n else 0
    if n == 0 or m == 0:
        return []
    size = max(n, m)
    inf = 10**12
    max_w = max((w for row in weights for w in row if w >= 0), default=0)
    forbidden = max_w + 10**7

    cost = [[forbidden] * (size + 1) for _ in range(size + 1)]
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            w = weights[i - 1][j - 1]
            cost[i][j] = max_w - w if w >= 0 else forbidden

    u = [0] * (size + 1)
    v = [0] * (size + 1)
    p = [0] * (size + 1)
    way = [0] * (size + 1)

    for i in range(1, size + 1):
        p[0] = i
        j0 = 0
        minv = [inf] * (size + 1)
        used = [False] * (size + 1)
        while True:
            used[j0] = True
            i0 = p[j0]
            delta = inf
            j1 = 0
            for j in range(1, size + 1):
                if not used[j]:
                    cur = cost[i0][j] - u[i0] - v[j]
                    if cur < minv[j]:
                        minv[j] = cur
                        way[j] = j0
                    if minv[j] < delta:
                        delta = minv[j]
                        j1 = j
            for j in range(size + 1):
                if used[j]:
                    u[p[j]] += delta
                    v[j] -= delta
                else:
                    minv[j] -= delta
            j0 = j1
            if p[j0] == 0:
                break
        while True:
            j1 = way[j0]
            p[j0] = p[j1]
            j0 = j1
            if j0 == 0:
                break

    assignment = [-1] * n
    for j in range(1, size + 1):
        row = p[j] - 1
        col = j - 1
        if 0 <= row < n and 0 <= col < m and weights[row][col] >= 0:
            assignment[row] = col
    return assignment


def score_pair(
    receipt: dict[str, Any],
    tx: dict[str, Any],
    window_days: int,
    tol: Decimal,
) -> dict[str, Any] | None:
    if receipt["currency"] != tx["currency"]:
        return None
    r_amt: Decimal = receipt["total_dec"]
    t_amt: Decimal = tx["amount"]
    if (r_amt >= 0) != (t_amt >= 0):
        return None
    diff = abs(abs(r_amt) - abs(t_amt))
    if diff > tol:
        return None

    date_diff: int | None = None
    if receipt["epoch_day"] is not None and tx["epoch_day"] is not None:
        date_diff = abs(receipt["epoch_day"] - tx["epoch_day"])
        if date_diff > window_days:
            return None

    amt_score = 1.0 if diff == 0 else max(0.0, 1.0 - float(diff) / max(1.0, float(tol) + 1.0))
    date_score = 0.55 if date_diff is None else max(0.0, 1.0 - date_diff / (window_days + 1))
    merch_sim = merchant_similarity(str(receipt.get("merchant") or ""), tx["normalized_merchant"])
    score = round(0.5 * amt_score + 0.3 * date_score + 0.2 * merch_sim, 4)

    reasons = [
        f"Exact amount ({fmt_currency(r_amt, receipt['currency'])})"
        if diff == 0
        else f"Within tolerance ({fmt_currency(diff, receipt['currency'])})",
        "Same date" if date_diff == 0 else (f"{date_diff} day(s) apart" if date_diff is not None else "Date missing on one side"),
        f"Merchant similarity {round(merch_sim * 100)}%",
    ]
    return {
        "receipt_id": receipt["document_id"],
        "transaction_id": tx["id"],
        "score": score,
        "reasons": reasons,
    }


def reconcile(
    receipts_raw: list[dict[str, Any]],
    txs: list[dict[str, Any]],
    *,
    window_days: int = 5,
    tolerance_dec: Decimal = Decimal("0"),
    top_k: int = 5,
    ambiguity_margin: float = 0.05,
) -> dict[str, Any]:
    receipts: list[dict[str, Any]] = []
    for r in receipts_raw:
        ccy = str(r.get("currency") or "USD").upper()
        _, scale = CURRENCY_SCALE.get(ccy, ("$", 2))
        tot = parse_decimal_amount(r.get("total"), scale)
        if tot is None:
            continue
        date_iso, epoch_day = parse_iso_day(r.get("date"))
        receipts.append({**r, "currency": ccy, "total_dec": tot, "date_iso": date_iso, "epoch_day": epoch_day})

    exact_buckets: dict[str, dict[Decimal, list[dict[str, Any]]]] = {}
    date_sorted: dict[str, list[dict[str, Any]]] = {}
    date_keys: dict[str, list[int]] = {}
    undated: dict[str, list[dict[str, Any]]] = {}

    for tx in txs:
        ccy = tx["currency"]
        exact_buckets.setdefault(ccy, {}).setdefault(tx["amount"], []).append(tx)
        if tx["epoch_day"] is not None:
            date_sorted.setdefault(ccy, []).append(tx)
        else:
            undated.setdefault(ccy, []).append(tx)

    for ccy, arr in date_sorted.items():
        arr.sort(key=lambda x: x["epoch_day"])
        date_keys[ccy] = [x["epoch_day"] for x in arr]

    candidates_by_r: dict[str, list[dict[str, Any]]] = {}
    involved_tx_ids: set[str] = set()
    tx_by_id = {tx["id"]: tx for tx in txs}

    for r in receipts:
        heap: list[tuple[float, str, dict[str, Any]]] = []
        ccy = r["currency"]
        if tolerance_dec == 0:
            pool = exact_buckets.get(ccy, {}).get(r["total_dec"], [])
        elif r["epoch_day"] is not None:
            sorted_list = date_sorted.get(ccy, [])
            keys = date_keys.get(ccy, [])
            start = bisect_left(keys, r["epoch_day"] - window_days)
            pool = []
            for idx in range(start, len(sorted_list)):
                if sorted_list[idx]["epoch_day"] > r["epoch_day"] + window_days:
                    break
                pool.append(sorted_list[idx])
            pool.extend(undated.get(ccy, []))
        else:
            pool = date_sorted.get(ccy, []) + undated.get(ccy, [])

        for tx in pool:
            scored = score_pair(r, tx, window_days, tolerance_dec)
            if not scored:
                continue
            item = (scored["score"], tx["id"], scored)
            if len(heap) < top_k:
                heapq.heappush(heap, item)
            elif scored["score"] > heap[0][0]:
                heapq.heapreplace(heap, item)

        top = sorted((it[2] for it in heap), key=lambda x: x["score"], reverse=True)
        if top:
            candidates_by_r[r["document_id"]] = top
            for c in top:
                involved_tx_ids.add(c["transaction_id"])

    active_r = [r for r in receipts if r["document_id"] in candidates_by_r]
    active_t = [tx_by_id[tid] for tid in involved_tx_ids]
    t_to_idx = {tx["id"]: j for j, tx in enumerate(active_t)}
    t_to_r: list[list[int]] = [[] for _ in active_t]
    for r_idx, r in enumerate(active_r):
        for c in candidates_by_r[r["document_id"]]:
            t_to_r[t_to_idx[c["transaction_id"]]].append(r_idx)

    visited_r = [False] * len(active_r)
    used_r: set[str] = set()
    used_t: set[str] = set()
    matches: list[dict[str, Any]] = []

    for start_r in range(len(active_r)):
        if visited_r[start_r]:
            continue
        comp_r: list[int] = []
        comp_t_set: set[int] = set()
        q = deque([start_r])
        visited_r[start_r] = True
        while q:
            r_idx = q.popleft()
            comp_r.append(r_idx)
            r_id = active_r[r_idx]["document_id"]
            for c in candidates_by_r[r_id]:
                t_idx = t_to_idx[c["transaction_id"]]
                if t_idx not in comp_t_set:
                    comp_t_set.add(t_idx)
                    for nr in t_to_r[t_idx]:
                        if not visited_r[nr]:
                            visited_r[nr] = True
                            q.append(nr)

        comp_t = sorted(comp_t_set)
        local_t = {active_t[g_t]["id"]: l_j for l_j, g_t in enumerate(comp_t)}
        weights = [[-1] * len(comp_t) for _ in comp_r]
        for l_i, g_r in enumerate(comp_r):
            for c in candidates_by_r[active_r[g_r]["document_id"]]:
                l_j = local_t.get(c["transaction_id"])
                if l_j is not None:
                    weights[l_i][l_j] = round(c["score"] * 10000)

        if len(comp_r) <= 80 and len(comp_t) <= 80:
            assign = hungarian_max_weight(weights)
        else:
            # Bounded greedy 1-to-1 fallback for massive connected clusters
            assign = [-1] * len(comp_r)
            local_used: set[int] = set()
            for l_i, g_r in enumerate(comp_r):
                r_id = active_r[g_r]["document_id"]
                for c in candidates_by_r[r_id]:
                    l_j = local_t.get(c["transaction_id"])
                    if l_j is not None and l_j not in local_used:
                        assign[l_i] = l_j
                        local_used.add(l_j)
                        break
        for l_i, l_j in enumerate(assign):
            if l_j < 0 or l_j >= len(comp_t):
                continue
            r = active_r[comp_r[l_i]]
            tx = active_t[comp_t[l_j]]
            if tx["id"] in used_t:
                continue
            cands = candidates_by_r[r["document_id"]]
            chosen = next((c for c in cands if c["transaction_id"] == tx["id"]), None)
            if chosen is None:
                continue
            used_r.add(r["document_id"])
            used_t.add(tx["id"])
            runner_up = next((c for c in cands if c["transaction_id"] != tx["id"]), None)
            ambiguous = runner_up is not None and abs(chosen["score"] - runner_up["score"]) <= ambiguity_margin
            matches.append(
                {
                    "status": "ambiguous" if ambiguous else "matched",
                    "confidence": chosen["score"],
                    "receipt_id": r["document_id"],
                    "receipt_merchant": r.get("merchant"),
                    "receipt_date": r.get("date_iso"),
                    "receipt_total": str(r["total_dec"]),
                    "transaction_id": tx["id"],
                    "transaction_row": tx["row_index"],
                    "transaction_date": tx["date_iso"] or tx["raw_date"],
                    "transaction_description": tx["description"],
                    "transaction_amount": str(tx["amount"]),
                    "currency": r["currency"],
                    "reasons": chosen["reasons"],
                }
            )

    unmatched_receipts = [
        {"document_id": r["document_id"], "merchant": r.get("merchant"), "total": str(r["total_dec"]), "currency": r["currency"]}
        for r in receipts
        if r["document_id"] not in used_r
    ]
    unmatched_txs = [
        {
            "id": tx["id"],
            "row_index": tx["row_index"],
            "date": tx["date_iso"] or tx["raw_date"],
            "description": tx["description"],
            "amount": str(tx["amount"]),
            "currency": tx["currency"],
        }
        for tx in txs
        if tx["id"] not in used_t
    ]

    # Split-payment two-sum check grouped by currency + window_days O(T + unmatched_R * E_ccy)
    split_hints: list[dict[str, Any]] = []
    unmatched_pool_by_ccy: dict[str, list[dict[str, Any]]] = {}
    for tx in txs:
        if tx["id"] not in used_t and tx["amount"] > 0:
            unmatched_pool_by_ccy.setdefault(tx["currency"], []).append(tx)

    for r in receipts:
        if r["document_id"] in used_r or r["total_dec"] <= 0:
            continue
        seen_amt: dict[Decimal, dict[str, Any]] = {}
        for tx in unmatched_pool_by_ccy.get(r["currency"], []):
            if tx["amount"] >= r["total_dec"]:
                continue
            if (
                r["epoch_day"] is not None
                and tx["epoch_day"] is not None
                and abs(r["epoch_day"] - tx["epoch_day"]) > window_days
            ):
                continue
            comp = r["total_dec"] - tx["amount"]
            if comp in seen_amt:
                p = seen_amt[comp]
                split_hints.append(
                    {
                        "receipt_id": r["document_id"],
                        "transaction_ids": [p["id"], tx["id"]],
                        "reason": f"Bank rows #{p['row_index']} ({p['amount']}) + #{tx['row_index']} ({tx['amount']}) sum to receipt total {r['total_dec']}.",
                    }
                )
                break
            seen_amt[tx["amount"]] = tx

    return {
        "schema_version": "1.0",
        "matched_count": len(matches),
        "ambiguous_count": sum(1 for m in matches if m["status"] == "ambiguous"),
        "unmatched_receipts_count": len(unmatched_receipts),
        "unmatched_transactions_count": len(unmatched_txs),
        "matches": matches,
        "unmatched_receipts": unmatched_receipts,
        "unmatched_transactions": unmatched_txs,
        "split_payment_hints": split_hints,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="1-to-1 bank statement CSV reconciliation.")
    parser.add_argument("--receipts", required=True, help="Audited receipts JSON output")
    parser.add_argument("--csv", required=True, help="Bank/card statement CSV path")
    parser.add_argument("--output", required=True, help="Reconciliation JSON output path")
    parser.add_argument("--window-days", type=int, default=5)
    parser.add_argument("--tolerance", default="0")
    parser.add_argument("--default-currency", default="USD")
    args = parser.parse_args(argv)

    rec_payload = json.loads(Path(args.receipts).read_text(encoding="utf-8"))
    docs = rec_payload["documents"] if isinstance(rec_payload, dict) and "documents" in rec_payload else rec_payload
    txs, skipped = load_bank_csv(Path(args.csv), default_currency=args.default_currency.upper())
    tol_dec = Decimal(args.tolerance)
    res = reconcile(docs, txs, window_days=args.window_days, tolerance_dec=tol_dec)
    res["csv_rows_parsed"] = len(txs)
    res["csv_rows_skipped"] = skipped
    Path(args.output).write_text(json.dumps(res, indent=2), encoding="utf-8")
    print(
        f"Reconciled {res['matched_count']} 1-to-1 matches "
        f"({res['ambiguous_count']} ambiguous), "
        f"{res['unmatched_transactions_count']} unmatched bank transactions -> {args.output}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
