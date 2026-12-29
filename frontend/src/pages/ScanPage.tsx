import { ShieldCheck, Upload } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { StatusBanner } from '../components/ui/StatusBanner';

export function ScanPage() {
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 pt-2">
        <h1 className="hero-gradient-text m-0 max-w-[680px] text-4xl font-semibold tracking-tight sm:text-5xl [text-wrap:balance]">
          Trust every number.
        </h1>
        <p className="m-0 max-w-[680px] text-base text-text-secondary [text-wrap:pretty]">
          Extract, verify, and reconcile receipts and invoices. Free, private, and open source.
        </p>
      </section>

      <Card className="p-8 text-center">
        <div className="mx-auto flex max-w-[540px] flex-col items-center gap-4">
          <div className="rounded-xl border border-border bg-subtle p-3">
            <Upload className="h-6 w-6 text-primary" aria-hidden="true" />
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/docs"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-primary bg-primary px-3 py-2 text-base font-semibold text-primary-foreground hover:bg-primary-hover transition-colors duration-300 ease-ease-craft"
            >
              Read privacy architecture
            </Link>
            <Button variant="secondary" disabled aria-disabled="true">
              Sample documents (Coming soon)
            </Button>
          </div>
          <p className="m-0 inline-flex items-center gap-2 text-sm text-text-secondary">
            <ShieldCheck className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
            <span>Documents stay inside your browser by default. Zero mandatory account or server upload.</span>
          </p>
        </div>
      </Card>

      <StatusBanner tone="info" title="Local-first document verification">
        Core navigation, accessible theme controls, and service health monitoring are active. Document upload, browser OCR, and exact arithmetic verification are in active development.
      </StatusBanner>
    </div>
  );
}
