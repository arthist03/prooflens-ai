export interface TourStep {
  id: string;
  title: string;
  route: string;
  routeLabel: string;
  targetId: string;
  fallbackTargetId?: string;
  description: string;
}

export const GUIDED_TOUR_STEPS: TourStep[] = [
  {
    id: 'samples',
    title: 'Load sample receipts',
    route: '/',
    routeLabel: 'Scan',
    targetId: 'tour-upload-samples',
    description:
      'Drop receipt images or PDFs here, or click Try sample documents to test everything locally in your browser.',
  },
  {
    id: 'ocr-switch',
    title: 'Switch OCR thresholding',
    route: '/',
    routeLabel: 'Scan',
    targetId: 'tour-ocr-controls',
    fallbackTargetId: 'tour-upload-samples',
    description:
      'Switch between Adaptive (shadows) and Otsu (clean scans), then run Web Worker OCR without freezing the page.',
  },
  {
    id: 'source-box',
    title: 'Trace numbers to the receipt',
    route: '/',
    routeLabel: 'Scan',
    targetId: 'tour-extracted-fields',
    fallbackTargetId: 'tour-ocr-controls',
    description:
      'Click any extracted field to highlight its source box on the receipt and fix typos with 50-step Undo/Redo.',
  },
  {
    id: 'tax-switch',
    title: 'Toggle the Tax rule switch',
    route: '/',
    routeLabel: 'Scan',
    targetId: 'tour-tax-rule-switch',
    fallbackTargetId: 'tour-upload-samples',
    description:
      'Switch between Auto, Tax-exclusive, and Tax-inclusive to immediately recalculate and spot billing discrepancies.',
  },
  {
    id: 'privacy-switch',
    title: 'Control local history & exports',
    route: '/',
    routeLabel: 'Scan',
    targetId: 'tour-history-switch',
    description:
      'History stays off by default. Export formula-safe CSV/Excel reports or wipe all local browser data anytime.',
  },
  {
    id: 'reconcile-tab',
    title: 'Reconcile bank CSVs 1-to-1',
    route: '/reconcile',
    routeLabel: 'Reconcile',
    targetId: 'tour-reconcile-sample',
    description:
      'Import card statements, map columns, and pair receipts against charges to spot missing receipts or money leaks.',
  },
  {
    id: 'benchmarks-tab',
    title: 'Inspect model benchmarks',
    route: '/benchmarks',
    routeLabel: 'Benchmarks',
    targetId: 'tour-benchmarks-table',
    fallbackTargetId: 'tour-tab-benchmarks',
    description:
      'Review real held-out accuracy, calibration error, and model comparisons across merchant-disjoint splits.',
  },
  {
    id: 'theme-switch',
    title: 'Switch theme & share feedback',
    route: '/feedback',
    routeLabel: 'Feedback',
    targetId: 'tour-theme-switch',
    description:
      'Toggle Light or Dark mode from the header switch anytime, or share anonymous rating feedback.',
  },
];
