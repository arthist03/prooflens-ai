import { Compass, Menu, Moon, Sun, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useTheme } from '../../hooks/themeContext';
import { TOUR_DISMISSED_STORAGE_KEY } from '../../services/localHistoryStore';
import { GuidedTourOverlay } from '../tour/GuidedTourOverlay';
import { Button } from '../ui/Button';

function shouldAutoStartTour(): boolean {
  try {
    if (window.localStorage.getItem(TOUR_DISMISSED_STORAGE_KEY) === 'true') {
      return false;
    }
    const path = window.location.pathname;
    return path === '/' || path === '/scan';
  } catch {
    return true;
  }
}

const NAV_ITEMS = [
  { to: '/', label: 'Scan' },
  { to: '/reconcile', label: 'Reconcile' },
  { to: '/benchmarks', label: 'Benchmarks' },
  { to: '/docs', label: 'Documentation' },
  { to: '/feedback', label: 'Feedback' },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState<boolean>(() => shouldAutoStartTour());
  const [tourStep, setTourStep] = useState(0);

  const handleCloseTour = () => {
    setTourOpen(false);
    try {
      window.localStorage.setItem(TOUR_DISMISSED_STORAGE_KEY, 'true');
    } catch {
      // Ignore storage restriction errors in hardened environments.
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-text-primary flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground focus:font-semibold"
      >
        Skip to main content
      </a>

      <div className="sticky top-3 z-40 px-2 sm:px-4 pt-3">
        <header className="mx-auto flex max-w-[1120px] items-center justify-between gap-2 sm:gap-3 rounded-2xl border border-border bg-surface/90 px-3 sm:px-4 py-2 backdrop-blur-md">
          <NavLink to="/" className="inline-flex items-center gap-2 font-semibold text-text-primary whitespace-nowrap">
            <svg
              viewBox="0 0 64 64"
              fill="none"
              className="h-6 w-6 shrink-0"
              aria-hidden="true"
            >
              <rect width="64" height="64" rx="16" fill="#2563EB" />
              <circle cx="27" cy="27" r="14" stroke="#FFFFFF" strokeWidth="5" />
              <path
                d="M21.5 27.5L25.5 31.5L33 23"
                stroke="#FFFFFF"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M37.5 37.5L47.5 47.5"
                stroke="#FFFFFF"
                strokeWidth="5.5"
                strokeLinecap="round"
              />
            </svg>
            <span>ProofLens AI</span>
          </NavLink>

          <nav aria-label="Primary" data-tour-id="tour-nav-tabs" className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                data-tour-id={`tour-tab-${item.to === '/' ? 'scan' : item.to.slice(1)}`}
                className={({ isActive }) =>
                  [
                    'rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-300 ease-ease-craft whitespace-nowrap',
                    isActive
                      ? 'border border-border bg-subtle text-text-primary font-semibold'
                      : 'border border-transparent text-text-secondary hover:bg-subtle hover:text-text-primary',
                  ].join(' ')
                }
              >
                {item.label}
              </NavLink>
            ))}
            <a
              href="https://github.com/arthist03/prooflens-ai"
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-transparent px-3 py-2 text-sm font-medium text-text-secondary hover:bg-subtle hover:text-text-primary transition-colors duration-300 ease-ease-craft whitespace-nowrap"
            >
              GitHub
            </a>
          </nav>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setTourStep(0);
                setTourOpen(true);
              }}
              aria-label="Start guided tour"
            >
              <Compass className="h-4 w-4 text-primary" aria-hidden="true" />
              <span className="hidden sm:inline">Guided tour</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              data-tour-id="tour-theme-switch"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            >
              {theme === 'light' ? (
                <Moon className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Sun className="h-4 w-4" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{theme === 'light' ? 'Dark' : 'Light'}</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              className="lg:hidden min-w-[44px] min-h-[44px]"
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </Button>
          </div>
        </header>
      </div>

      {mobileOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          className="fixed inset-0 z-50 flex flex-col gap-3 bg-canvas/95 p-6 backdrop-blur-md lg:hidden"
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold text-base">ProofLens AI</span>
            <Button variant="secondary" size="sm" aria-label="Close navigation menu" onClick={() => setMobileOpen(false)}>
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Close</span>
            </Button>
          </div>
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setMobileOpen(false)}
              className="rounded-lg border border-border bg-surface px-4 py-3 text-base font-medium text-text-primary"
            >
              {item.label}
            </NavLink>
          ))}
          <a
            href="https://github.com/arthist03/prooflens-ai"
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-border bg-surface px-4 py-3 text-base font-medium text-text-primary"
          >
            GitHub
          </a>
          <Button
            variant="secondary"
            size="md"
            onClick={() => {
              setMobileOpen(false);
              setTourStep(0);
              setTourOpen(true);
            }}
          >
            <Compass className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Start guided tour</span>
          </Button>
        </div>
      ) : null}

      <GuidedTourOverlay
        isOpen={tourOpen}
        stepIndex={tourStep}
        onClose={handleCloseTour}
        onChangeStep={setTourStep}
      />

      <main id="main-content" className="mx-auto w-full max-w-[1120px] flex-1 px-4 py-8">
        {children}
      </main>

      <footer className="border-t border-border px-4 py-6">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-4 text-xs text-text-secondary">
          <span>ProofLens AI · Privacy first AI Expense Auditor</span>
          <span>Local processing mode · Assists expense review without legal or tax certification</span>
        </div>
      </footer>
    </div>
  );
}
