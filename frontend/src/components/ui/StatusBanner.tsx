import { AlertCircle, CheckCircle2, Info, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

type BannerTone = 'info' | 'success' | 'warning' | 'error';

interface StatusBannerProps {
  tone: BannerTone;
  title: string;
  children?: ReactNode;
}

const TONE_MAP: Record<BannerTone, { classes: string; Icon: typeof Info }> = {
  info: {
    classes: 'border-border bg-subtle text-text-primary',
    Icon: Info,
  },
  success: {
    classes: 'border-success bg-surface text-success',
    Icon: CheckCircle2,
  },
  warning: {
    classes: 'border-warning bg-surface text-warning',
    Icon: TriangleAlert,
  },
  error: {
    classes: 'border-error bg-surface text-error',
    Icon: AlertCircle,
  },
};

export function StatusBanner({ tone, title, children }: StatusBannerProps) {
  const { classes, Icon } = TONE_MAP[tone];
  const role = tone === 'error' ? 'alert' : 'status';

  return (
    <div role={role} className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${classes}`}>
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <p className="m-0 font-semibold">{title}</p>
        {children ? <div className="mt-1 text-text-secondary">{children}</div> : null}
      </div>
    </div>
  );
}
