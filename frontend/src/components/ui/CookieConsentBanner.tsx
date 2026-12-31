import { Cookie } from 'lucide-react';
import { Button } from './Button';

interface CookieConsentBannerProps {
  visible: boolean;
  tourOpen: boolean;
  onAccept: () => void;
  onDecline: () => void;
}

export function CookieConsentBanner({
  visible,
  tourOpen,
  onAccept,
  onDecline,
}: CookieConsentBannerProps) {
  if (!visible) return null;

  return (
    <aside
      aria-label="Cookie preferences"
      className={[
        'fixed z-40 rounded-2xl border border-border bg-surface p-3.5 shadow-lg transition-all duration-300 ease-ease-craft',
        tourOpen
          ? 'top-[76px] left-2 right-2 sm:top-auto sm:bottom-4 sm:left-4 sm:right-auto sm:w-[360px]'
          : 'bottom-4 left-2 right-2 sm:left-4 sm:right-auto sm:w-[360px]',
      ].join(' ')}
    >
      <div className="flex items-start gap-2.5">
        <Cookie className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <div className="flex-1 min-w-0">
          <p className="m-0 text-xs font-semibold text-text-primary">Cookie preference</p>
          <p className="m-0 mt-1 text-[11px] leading-relaxed text-text-secondary [text-wrap:pretty]">
            Allow one essential cookie to remember that you viewed the guided tour so it stays hidden on refresh. Zero tracking or analytics cookies.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={onDecline}>
              <span>Decline</span>
            </Button>
            <Button variant="primary" size="sm" onClick={onAccept}>
              <span>Accept cookies</span>
            </Button>
          </div>
        </div>
      </div>
    </aside>
  );
}
