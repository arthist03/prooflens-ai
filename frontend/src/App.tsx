import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { AuditSessionProvider } from './context/AuditSessionContext';
import { ThemeProvider } from './hooks/useTheme';
import { FeedbackPage } from './pages/FeedbackPage';
import {
  BenchmarksPage,
  DocsPage,
  NotFoundPage,
} from './pages/PlaceholderPages';
import { ReconcilePage } from './pages/ReconcilePage';
import { ScanPage } from './pages/ScanPage';

export function App() {
  return (
    <ThemeProvider>
      <AuditSessionProvider>
        <BrowserRouter>
          <AppShell>
            <Routes>
              <Route path="/" element={<ScanPage />} />
              <Route path="/scan" element={<ScanPage />} />
              <Route path="/reconcile" element={<ReconcilePage />} />
              <Route path="/benchmarks" element={<BenchmarksPage />} />
              <Route path="/docs" element={<DocsPage />} />
              <Route path="/feedback" element={<FeedbackPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </AppShell>
        </BrowserRouter>
      </AuditSessionProvider>
    </ThemeProvider>
  );
}

export default App;
