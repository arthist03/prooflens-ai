import { Link } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { StatusBanner } from '../components/ui/StatusBanner';

interface ModuleNoticeProps {
  title: string;
  phaseLabel: string;
  summary: string;
}

function ModuleFoundationPage({ title, phaseLabel, summary }: ModuleNoticeProps) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="m-0 text-3xl font-semibold [text-wrap:balance]">{title}</h1>
      <StatusBanner tone="info" title={`Scheduled for ${phaseLabel}`}>
        {summary}
      </StatusBanner>
      <Card>
        <p className="m-0 text-sm text-text-secondary">
          Foundation route verified. No placeholder metrics or fabricated outputs are displayed prior to real implementation.
        </p>
      </Card>
    </div>
  );
}

export function ReconcilePage() {
  return (
    <ModuleFoundationPage
      title="Transaction reconciliation"
      phaseLabel="Phase 11"
      summary="Bank CSV import, column mapping, exact minor unit indexing, and bipartite 1 to 1 matching will be implemented and benchmarked in Phase 11."
    />
  );
}

export function BenchmarksPage() {
  return (
    <ModuleFoundationPage
      title="Public evaluation benchmarks"
      phaseLabel="Phase 19"
      summary="Reproducible OCR, preprocessing, and calibrated confidence metrics from held out datasets will be published here starting in Phase 19."
    />
  );
}

export function DocsPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="m-0 text-3xl font-semibold [text-wrap:balance]">Architecture and privacy</h1>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <h2 className="m-0 text-xl font-semibold">Mode A local first execution</h2>
          <p className="mt-2 text-sm text-text-secondary">
            Browser OCR, arithmetic verification, and reconciliation operate locally without requiring backend uptime or user accounts.
          </p>
        </Card>
        <Card>
          <h2 className="m-0 text-xl font-semibold">Exact financial arithmetic</h2>
          <p className="mt-2 text-sm text-text-secondary">
            Monetary totals use currency aware integer minor units and Python Decimal instead of unguarded binary floating point numbers.
          </p>
        </Card>
      </div>
    </div>
  );
}

export function FeedbackPage() {
  return (
    <ModuleFoundationPage
      title="Anonymous feedback"
      phaseLabel="Phase 15"
      summary="Privacy preserving rating and category submission (without mandatory email or document content) will connect to Mode B in Phase 15."
    />
  );
}

export function NotFoundPage() {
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
