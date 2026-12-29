import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { ThemeProvider } from './hooks/useTheme';
import {
  BenchmarksPage,
  DocsPage,
  FeedbackPage,
  NotFoundPage,
  ReconcilePage,
} from './pages/PlaceholderPages';
import { ScanPage } from './pages/ScanPage';

export function App() {
  return (
    <ThemeProvider>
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
    </ThemeProvider>
  );
}

export default App;
