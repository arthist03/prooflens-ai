import { lazy, Suspense } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { Card } from './components/ui/Card';
import { AuditSessionProvider } from './context/AuditSessionContext';
import { ThemeProvider } from './hooks/useTheme';
import { ScanPage } from './pages/ScanPage';

const ReconcilePage = lazy(() =>
  import('./pages/ReconcilePage').then((m) => ({ default: m.ReconcilePage })),
);
const BenchmarksPage = lazy(() =>
  import('./pages/BenchmarksPage').then((m) => ({ default: m.BenchmarksPage })),
);
const DocsPage = lazy(() =>
  import('./pages/DocsPage').then((m) => ({ default: m.DocsPage })),
);
const FeedbackPage = lazy(() =>
  import('./pages/FeedbackPage').then((m) => ({ default: m.FeedbackPage })),
);

function NotFoundPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="m-0 text-3xl font-semibold">Page not found</h1>
      <p className="m-0 text-sm text-text-secondary">The requested route does not exist in ProofLens AI.</p>
      <div>
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center rounded-lg border border-primary bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground"
        >
          Return to Scan
        </Link>
      </div>
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AuditSessionProvider>
        <BrowserRouter>
          <AppShell>
            <Suspense
              fallback={
                <Card className="p-6 text-xs text-text-secondary">
                  Loading workspace module...
                </Card>
              }
            >
              <Routes>
                <Route path="/" element={<ScanPage />} />
                <Route path="/scan" element={<ScanPage />} />
                <Route path="/reconcile" element={<ReconcilePage />} />
                <Route path="/benchmarks" element={<BenchmarksPage />} />
                <Route path="/docs" element={<DocsPage />} />
                <Route path="/feedback" element={<FeedbackPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </AppShell>
        </BrowserRouter>
      </AuditSessionProvider>
    </ThemeProvider>
  );
}

export default App;
