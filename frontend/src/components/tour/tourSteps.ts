export interface TourStep {
  title: string;
  route: string;
  routeLabel: string;
  description: string;
  highlightTip: string;
}

export const GUIDED_TOUR_STEPS: TourStep[] = [
  {
    title: '1. Drop receipts, PDFs, or load a sample',
    route: '/',
    routeLabel: 'Scan Workspace',
    description:
      'Start by dragging receipt images or multi-page PDFs into the dropzone, capturing via camera, or clicking Try sample documents to test immediately with zero upload.',
    highlightTip:
      'All magic-byte signatures, size checks (10 MB max), and queue deduplication run locally inside your browser.',
  },
  {
    title: '2. Enhance image quality & run Web Worker OCR',
    route: '/',
    routeLabel: 'Scan Workspace',
    description:
      'Rotate skewed receipts, crop noisy margins, and click Run OCR (or Compare original vs CV) to measure Laplacian sharpness, binarize shadows, and read word coordinates inside a background Web Worker.',
    highlightTip: 'Zero main-thread freezing—cancel anytime with one click.',
  },
  {
    title: '3. Trace every extracted number back to the image',
    route: '/',
    routeLabel: 'Scan Workspace',
    description:
      'Click any extracted field (Merchant, Subtotal, Discount, Tax, Line Items, Total) to highlight its exact [0..1] source box directly over the receipt image, and refine typos with 50-step Undo/Redo.',
    highlightTip:
      'Amounts stay exact in integer minor units across USD, INR, EUR, GBP, JPY, CAD, AUD, and BHD.',
  },
  {
    title: '4. Audit expenses & catch potential overcharges',
    route: '/',
    routeLabel: 'Scan Workspace',
    description:
      'ProofLens AI automatically cross-checks line items, multi-component taxes, discounts, refunds, tax-inclusive vs exclusive totals, and duplicate scans—highlighting exact discrepancies in plain English.',
    highlightTip: 'Missing required subtotals trigger an honest Insufficient Data status instead of guessing.',
  },
  {
    title: '5. Export formula-safe reports & ask grounded Q&A',
    route: '/',
    routeLabel: 'Scan Workspace',
    description:
      'Download sanitized CSV, dependency-free multi-sheet Excel (.xlsx), or schema-versioned JSON reports, and ask Evidence-Grounded Q&A questions about totals, highest taxes, or flagged bills.',
    highlightTip:
      'Leading =, +, -, @, tab, and CR triggers are neutralized automatically to prevent spreadsheet injection.',
  },
  {
    title: '6. Reconcile bank statement CSVs 1-to-1',
    route: '/reconcile',
    routeLabel: 'Reconcile Workspace',
    description:
      'Import your card or bank statement CSV, map columns cleanly, and pair scanned receipts 1-to-1 via Hash Bucketing + Binary Search + Levenshtein + Hungarian matching to surface unmatched charges and leaks.',
    highlightTip:
      'Try the built-in Live Benchmark table to measure Brute Force vs Indexed + Hungarian runtime.',
  },
  {
    title: '7. Inspect reproducible ML & calibration benchmarks',
    route: '/benchmarks',
    routeLabel: 'Benchmarks Dashboard',
    description:
      'Review real held-out evaluation runs comparing Raw OCR, CV preprocessing, deterministic verification, Scikit-learn calibration, and PyTorch/ONNX models on merchant-disjoint splits.',
    highlightTip:
      'Only real measured metrics from evaluation artifacts or Mode B APIs are shown—never fabricated scores.',
  },
  {
    title: '8. Stay in control of privacy & share feedback',
    route: '/feedback',
    routeLabel: 'Feedback & Privacy',
    description:
      'Local history persistence in IndexedDB is strictly opt-in (default OFF), and Clear all local data wipes everything in one click. Share optional rating feedback without an email or financial payload.',
    highlightTip: 'You can replay this Guided Tour anytime from the header.',
  },
];
