import { Cpu, Database, FileSpreadsheet, Lock, ShieldCheck } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { StatusBanner } from '../components/ui/StatusBanner';

export function DocsPage() {
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2 pt-2">
        <h1 className="m-0 text-3xl font-semibold [text-wrap:balance]">
          Architecture, privacy, and documentation
        </h1>
        <p className="m-0 max-w-[720px] text-sm text-text-secondary [text-wrap:pretty]">
          Technical guarantees behind ProofLens AI: browser-first Mode A execution, optional Mode B FastAPI + Redis services, formula-safe exports, and deterministic financial arithmetic.
        </p>
      </section>

      <StatusBanner tone="info" title="Review assistance notice">
        ProofLens AI assists human expense and invoice review. It never certifies legal validity, tax compliance, or document authenticity from an arithmetic check or model probability alone.
      </StatusBanner>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="p-4">
          <h2 className="m-0 text-lg font-semibold flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" />
            <span>Local-first browser execution (Mode A)</span>
          </h2>
          <p className="mt-2 mb-0 text-sm text-text-secondary leading-relaxed">
            Upload validation (magic bytes), CV preprocessing (grayscale, median filter, Otsu, integral-image adaptive thresholding, Laplacian blur scoring), PDF rasterization, Tesseract.js OCR, structured extraction, arithmetic auditing, bank reconciliation, and CSV/Excel exports run locally inside your browser tab at $0 infrastructure cost.
          </p>
        </Card>

        <Card className="p-4">
          <h2 className="m-0 text-lg font-semibold flex items-center gap-2">
            <Cpu className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Exact minor-unit &amp; Decimal math</span>
          </h2>
          <p className="mt-2 mb-0 text-sm text-text-secondary leading-relaxed">
            Monetary totals never use binary IEEE-754 floating point arithmetic. Currency-aware minor units (`USD/INR/EUR` scale 2, `JPY` scale 0, `BHD` scale 3) on the client and Python `Decimal` on the server preserve cent-accurate reconciliation across line items, multi-component taxes, discounts, and refunds.
          </p>
        </Card>

        <Card className="p-4">
          <h2 className="m-0 text-lg font-semibold flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Spreadsheet formula injection safety</span>
          </h2>
          <p className="mt-2 mb-0 text-sm text-text-secondary leading-relaxed">
            Untrusted OCR strings starting with `=`, `+`, `-`, `@`, tab, or carriage return are automatically escaped with a leading apostrophe before CSV quoting or OOXML `.xlsx` `inlineStr` emission, while validated monetary amounts serialize cleanly as numeric spreadsheet cells.
          </p>
        </Card>

        <Card className="p-4">
          <h2 className="m-0 text-lg font-semibold flex items-center gap-2">
            <Database className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Optional self-hosted services (Mode B)</span>
          </h2>
          <p className="mt-2 mb-0 text-sm text-text-secondary leading-relaxed">
            Self-hosted deployments pair FastAPI (`/api/v1/health/*`, `/api/v1/audit/verify`, `/api/v1/feedback`, `/api/v1/benchmarks`, `/api/v1/models`) with PostgreSQL/SQLAlchemy + Alembic migrations and Redis Cache-Aside + rate limiting, degrading gracefully whenever Redis or the backend is offline.
          </p>
        </Card>

        <Card className="p-4 md:col-span-2">
          <h2 className="m-0 text-lg font-semibold flex items-center gap-2">
            <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Zero-retention privacy &amp; data control</span>
          </h2>
          <p className="mt-2 mb-0 text-sm text-text-secondary leading-relaxed">
            Local audit history in IndexedDB defaults OFF unless you explicitly opt in. Server-side logs use an allowlist JSON formatter that drops raw document payloads, and Redis caches only public benchmark summaries, model metadata, ephemeral SHA-256 job status, and rate-limit counters.
          </p>
        </Card>
      </div>
    </div>
  );
}
