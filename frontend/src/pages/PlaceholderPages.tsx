import { Link } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { StatusBanner } from '../components/ui/StatusBanner';

interface ModuleNoticeProps {
  title: string;
  statusTitle: string;
  summary: string;
}

function ModuleNoticePage({ title, statusTitle, summary }: ModuleNoticeProps) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="m-0 text-3xl font-semibold [text-wrap:balance]">{title}</h1>
      <StatusBanner tone="info" title={statusTitle}>
        {summary}
      </StatusBanner>
      <Card>
        <p className="m-0 text-sm text-text-secondary">
          No placeholder metrics or synthetic activity are displayed prior to real engine verification.
        </p>
      </Card>
    </div>
  );
}

export function ReconcilePage() {
  return (
    <ModuleNoticePage
      title="Transaction reconciliation"
      statusTitle="Module in development"
      summary="Bank CSV import, column mapping, exact minor unit indexing, and 1 to 1 match explanations are currently in development."
    />
  );
}

export function BenchmarksPage() {
  return (
    <ModuleNoticePage
      title="Public evaluation benchmarks"
      statusTitle="Reproducible benchmarks coming soon"
      summary="OCR, preprocessing, and calibrated confidence metrics from held out datasets will be published here once evaluation pipelines run."
    />
  );
}

export function DocsPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="m-0 text-3xl font-semibold [text-wrap:balance]">Architecture and privacy</h1>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <h2 className="m-0 text-xl font-semibold">Local first browser execution</h2>
          <p className="mt-2 text-sm text-text-secondary">
            Browser OCR, arithmetic verification, and reconciliation run locally without requiring server availability or user accounts.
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
    <ModuleNoticePage
      title="Anonymous feedback"
      statusTitle="Module in development"
      summary="Privacy preserving rating and category submission without mandatory email or document payloads will connect here shortly."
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
