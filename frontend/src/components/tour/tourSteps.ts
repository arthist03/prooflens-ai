export type TourControlKind = 'button' | 'switch' | 'tab' | 'panel';

export interface TourStep {
  id: string;
  shortLabel: string;
  title: string;
  route: string;
  routeLabel: string;
  targetId: string;
  fallbackTargetId?: string;
  targetLabel: string;
  controlKind: TourControlKind;
  description: string;
  howControlWorks: string;
  highlightTip: string;
}

export const GUIDED_TOUR_STEPS: TourStep[] = [
  {
    id: 'samples',
    shortLabel: 'Samples',
    title: '1. Drop receipts, PDFs, or load a sample',
    route: '/',
    routeLabel: 'Scan Workspace',
    targetId: 'tour-upload-samples',
    targetLabel: 'Try sample documents button',
    controlKind: 'button',
    description:
      'Start by dragging receipt images or multi-page PDFs into the dropzone, capturing via camera, or clicking Try sample documents to test immediately with zero server upload.',
    howControlWorks:
      'Clicking Try sample documents generates synthetic receipts inside your browser so you can practice OCR, editing, and expense checks right away.',
    highlightTip:
      'All magic-byte signatures, size checks (10 MB max), and queue deduplication run locally inside your browser.',
  },
  {
    id: 'ocr-switch',
    shortLabel: 'OCR Switch',
    title: '2. Switch thresholding & run Web Worker OCR',
    route: '/',
    routeLabel: 'Scan Workspace',
    targetId: 'tour-ocr-controls',
    fallbackTargetId: 'tour-upload-samples',
    targetLabel: 'Threshold switch & Run OCR controls',
    controlKind: 'switch',
    description:
      'Switch between Adaptive (Integral Mean) for uneven shadows and Global Otsu for clean scans, then run Run OCR or Compare original vs CV inside a non-blocking Web Worker.',
    howControlWorks:
      'Adaptive thresholding adapts locally around creases and lighting glare; Otsu picks one crisp global cutoff for clean flatbed scans.',
    highlightTip: 'Zero main-thread freezing. Cancel any OCR job cleanly in one click.',
  },
  {
    id: 'source-box',
    shortLabel: 'Source Box',
    title: '3. Trace every extracted number to its box',
    route: '/',
    routeLabel: 'Scan Workspace',
    targetId: 'tour-extracted-fields',
    fallbackTargetId: 'tour-ocr-controls',
    targetLabel: 'Extracted fields & 50-step Undo/Redo',
    controlKind: 'panel',
    description:
      'Select any extracted field (Merchant, Subtotal, Discount, Tax, Line Items, Total) to highlight its exact [0..1] source box directly over the receipt image.',
    howControlWorks:
      'Focusing or clicking any amount input jumps the visual highlight box over that region on the left receipt preview.',
    highlightTip:
      'Amounts stay exact in integer minor units across USD, INR, EUR, GBP, JPY, CAD, AUD, and BHD.',
  },
  {
    id: 'tax-switch',
    shortLabel: 'Tax Switch',
    title: '4. Toggle Tax Rule to catch overcharges',
    route: '/',
    routeLabel: 'Scan Workspace',
    targetId: 'tour-tax-rule-switch',
    fallbackTargetId: 'tour-upload-samples',
    targetLabel: 'Tax rule switch (Auto / Exclusive / Inclusive)',
    controlKind: 'switch',
    description:
      'Receipts vary: some list tax separately (exclusive), while others bake VAT or GST into the sticker price (inclusive). Switch modes to see how the Expense Audit recalculates.',
    howControlWorks:
      'Exclusive checks Subtotal - Discount + Tax = Total. Inclusive verifies Tax is contained inside Total and detects double-counted charges.',
    highlightTip: 'Missing subtotals trigger an honest Insufficient Data status instead of guessing.',
  },
  {
    id: 'privacy-switch',
    shortLabel: 'Privacy',
    title: '5. Control exports & opt-in IndexedDB history',
    route: '/',
    routeLabel: 'Scan Workspace',
    targetId: 'tour-history-switch',
    targetLabel: 'Opt-in IndexedDB history switch & Wipe button',
    controlKind: 'switch',
    description:
      'Download formula-safe CSV, multi-sheet Excel (.xlsx), or JSON reports. Keep local IndexedDB history off by default, or opt in only when you want audits saved across refreshes.',
    howControlWorks:
      'Turning this switch OFF stops saving new history, and Clear all local data immediately wipes every stored record and uploaded tab file.',
    highlightTip:
      'Leading =, +, -, @, tab, and CR triggers are neutralized automatically to prevent spreadsheet injection.',
  },
  {
    id: 'reconcile-tab',
    shortLabel: 'Reconcile',
    title: '6. Switch to Reconcile & pair card statements',
    route: '/reconcile',
    routeLabel: 'Reconcile Workspace',
    targetId: 'tour-reconcile-sample',
    targetLabel: 'Reconcile tab · Load sample statement',
    controlKind: 'tab',
    description:
      'Switch to the Reconcile tab to import card or bank statement CSVs, map columns cleanly, and run 1-to-1 matching to spot missing receipts and unexpected recurring charges.',
    howControlWorks:
      'Loads sample bank rows so you can adjust date/amount tolerance switches and see Matched, Ambiguous, and Unmatched transactions immediately.',
    highlightTip:
      'Also includes the Live DSA Benchmark button comparing Brute Force vs Indexed + Hungarian runtime.',
  },
  {
    id: 'benchmarks-tab',
    shortLabel: 'Benchmarks',
    title: '7. Inspect model & calibration benchmarks',
    route: '/benchmarks',
    routeLabel: 'Benchmarks Dashboard',
    targetId: 'tour-benchmarks-table',
    fallbackTargetId: 'tour-tab-benchmarks',
    targetLabel: 'Benchmarks tab · Experiment comparison table',
    controlKind: 'tab',
    description:
      'Switch to the Benchmarks tab to inspect real held-out evaluation runs comparing Raw OCR, deterministic verification, Scikit-learn calibration, and PyTorch/ONNX models.',
    howControlWorks:
      'Compare Macro F1, ROC-AUC, Brier Score, ECE calibration error, and Selective Accuracy across merchant-disjoint test documents.',
    highlightTip:
      'Only recorded evaluation artifacts or Mode B APIs appear here—never synthetic accuracy numbers.',
  },
  {
    id: 'theme-switch',
    shortLabel: 'Theme',
    title: '8. Toggle Dark / Light theme & share feedback',
    route: '/feedback',
    routeLabel: 'Feedback & Privacy',
    targetId: 'tour-theme-switch',
    targetLabel: 'Header Dark / Light theme switch',
    controlKind: 'switch',
    description:
      'Toggle between high-contrast Light and Dark themes anytime from the header switch, and share optional feedback with zero required email or financial data.',
    howControlWorks:
      'Switches all CSS surface, border, and contrast tokens instantly while keeping tabular numbers crisp in low-light or bright environments.',
    highlightTip: 'Replay or jump to any step tab anytime from the Guided tour header button.',
  },
];
