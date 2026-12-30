# Bank Reconciliation & Duplicate Rules

1. **Strict 1-to-1 Assignment:** `reconcile_transactions.py` solves connected-component Maximum-Weight Bipartite Matching (Hungarian algorithm) so a single bank transaction can never silently satisfy two different receipts.
2. **Scoring Weights:** `0.50 * amount_match + 0.30 * date_proximity + 0.20 * merchant_similarity` (combining normalized DP Levenshtein & token Jaccard similarity after stripping POS/ACH/card-terminal noise such as `SQ *`, `TST*`, `PAYPAL *`).
3. **Ambiguity Ties:** Whenever a second candidate transaction scores within `0.05` of the winning match, the match is tagged `"ambiguous"` so a human confirms the right row.
4. **Split-Payment & Unmatched Hints:** Unmatched bank rows without receipts are listed clearly to surface potential forgotten subscriptions or double charges; pairs of same-currency bank charges summing exactly to one unmatched receipt are surfaced under `split_payment_hints`.
