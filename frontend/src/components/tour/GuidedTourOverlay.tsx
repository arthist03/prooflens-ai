import { CheckCircle2, Compass, MousePointerClick, Sparkles, SunMoon, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuditSession } from '../../context/useAuditSession';
import type { TaxCalculationMode } from '../../domain/verificationEngine';
import { useTheme } from '../../hooks/themeContext';
import { Button } from '../ui/Button';
import { GUIDED_TOUR_STEPS } from './tourSteps';

interface GuidedTourOverlayProps {
  isOpen: boolean;
  stepIndex: number;
  onClose: () => void;
  onChangeStep: (nextIndex: number) => void;
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
  label: string;
}

const TAX_MODE_CYCLE: TaxCalculationMode[] = ['auto', 'exclusive', 'inclusive'];

export function GuidedTourOverlay({
  isOpen,
  stepIndex,
  onClose,
  onChangeStep,
}: GuidedTourOverlayProps) {
  const navigate = useNavigate();
  const { queue, ocr, extraction } = useAuditSession();
  const { theme, toggleTheme } = useTheme();

  const safeIndex = Math.min(Math.max(0, stepIndex), GUIDED_TOUR_STEPS.length - 1);
  const step = GUIDED_TOUR_STEPS[safeIndex]!;

  const [hoveredStepIdx, setHoveredStepIdx] = useState<number | null>(null);
  const [interactedStepIds, setInteractedStepIds] = useState<Record<string, boolean>>({});
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [tourActionFeedback, setTourActionFeedback] = useState<string | null>(null);

  const markInteracted = useCallback((stepId: string) => {
    setInteractedStepIds((prev) => (prev[stepId] ? prev : { ...prev, [stepId]: true }));
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setTourActionFeedback(null);
    if (window.location.pathname !== step.route) {
      navigate(step.route);
    }
  }, [isOpen, step.route, step.id, navigate]);

  // Measure and spotlight the live switch / tab / control on the page
  useEffect(() => {
    if (!isOpen) {
      setTargetRect(null);
      return;
    }

    let attachedEl: Element | null = null;

    const handleDirectInteraction = () => {
      markInteracted(step.id);
    };

    const findTarget = (): Element | null => {
      const primary = document.querySelector(`[data-tour-id="${step.targetId}"]`);
      if (primary) return primary;
      if (step.fallbackTargetId) {
        return document.querySelector(`[data-tour-id="${step.fallbackTargetId}"]`);
      }
      return null;
    };

    const syncTargetRect = () => {
      const el = findTarget();
      if (el !== attachedEl) {
        if (attachedEl) {
          attachedEl.removeEventListener('click', handleDirectInteraction);
          attachedEl.removeEventListener('change', handleDirectInteraction);
        }
        attachedEl = el;
        if (attachedEl) {
          attachedEl.addEventListener('click', handleDirectInteraction);
          attachedEl.addEventListener('change', handleDirectInteraction);
        }
      }

      if (!el) {
        setTargetRect(null);
        return;
      }

      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        setTargetRect(null);
        return;
      }

      setTargetRect({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
        label: step.targetLabel,
      });
    };

    const scrollAndMeasure = () => {
      const el = findTarget();
      if (el && typeof (el as HTMLElement).scrollIntoView === 'function') {
        try {
          (el as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'center' });
        } catch {
          // Safe fallback for minimal environments
        }
      }
      syncTargetRect();
    };

    const rafId = window.requestAnimationFrame(scrollAndMeasure);
    window.addEventListener('resize', syncTargetRect);
    window.addEventListener('scroll', syncTargetRect, true);

    const observer =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(() => syncTargetRect())
        : null;
    observer?.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncTargetRect);
      window.removeEventListener('scroll', syncTargetRect, true);
      observer?.disconnect();
      if (attachedEl) {
        attachedEl.removeEventListener('click', handleDirectInteraction);
        attachedEl.removeEventListener('change', handleDirectInteraction);
      }
    };
  }, [isOpen, step.id, step.targetId, step.fallbackTargetId, step.targetLabel, markInteracted]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && safeIndex < GUIDED_TOUR_STEPS.length - 1) {
        onChangeStep(safeIndex + 1);
      } else if (e.key === 'ArrowLeft' && safeIndex > 0) {
        onChangeStep(safeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, safeIndex, onClose, onChangeStep]);

  if (!isOpen) return null;

  const isFirst = safeIndex === 0;
  const isLast = safeIndex === GUIDED_TOUR_STEPS.length - 1;
  const hoveredStep = hoveredStepIdx !== null ? GUIDED_TOUR_STEPS[hoveredStepIdx] : null;

  const stepAlreadySatisfied =
    Boolean(interactedStepIds[step.id]) ||
    (step.id === 'samples' && queue.documents.length > 0) ||
    (step.id === 'ocr-switch' && ocr.pages.length > 0);

  const handleStepInteractiveAction = async () => {
    if (step.id === 'samples') {
      await queue.loadSampleDocuments();
      markInteracted('samples');
      setTourActionFeedback('Sample receipts loaded into your browser queue.');
      return;
    }

    if (step.id === 'ocr-switch') {
      if (!queue.selectedDocument) {
        await queue.loadSampleDocuments();
        markInteracted('samples');
        setTourActionFeedback('Loaded sample receipts first — click Run OCR on the highlighted control.');
        return;
      }
      if (ocr.status !== 'running') {
        markInteracted('ocr-switch');
        setTourActionFeedback('Started Web Worker OCR with adaptive thresholding.');
        await ocr.runOcrOnDocument(queue.selectedDocument, 'adaptive');
      }
      return;
    }

    if (step.id === 'source-box') {
      if (!queue.selectedDocument) {
        await queue.loadSampleDocuments();
        markInteracted('samples');
        setTourActionFeedback('Loaded sample receipts — run OCR to inspect highlighted source boxes.');
        return;
      }
      if (ocr.pages.length === 0 && ocr.status !== 'running') {
        markInteracted('source-box');
        setTourActionFeedback('Running OCR so extracted fields and source boxes appear.');
        await ocr.runOcrOnDocument(queue.selectedDocument, 'adaptive');
        return;
      }
      markInteracted('source-box');
      setTourActionFeedback('Click any extracted field card on the right to see its yellow source box.');
      return;
    }

    if (step.id === 'tax-switch') {
      const idx = TAX_MODE_CYCLE.indexOf(extraction.taxMode);
      const nextMode = TAX_MODE_CYCLE[(idx + 1) % TAX_MODE_CYCLE.length]!;
      extraction.setTaxMode(nextMode);
      markInteracted('tax-switch');
      setTourActionFeedback(`Switched Tax rule to "${nextMode}".`);
      return;
    }

    if (step.id === 'reconcile-tab') {
      window.dispatchEvent(new CustomEvent('prooflens:load-sample-csv'));
      markInteracted('reconcile-tab');
      setTourActionFeedback('Loaded 3 sample bank transactions into the CSV mapper.');
      return;
    }

    if (step.id === 'theme-switch') {
      toggleTheme();
      markInteracted('theme-switch');
      setTourActionFeedback(`Switched theme to ${theme === 'light' ? 'dark' : 'light'} mode.`);
    }
  };

  return (
    <>
      {targetRect ? (
        <div
          aria-hidden="true"
          data-testid="tour-spotlight-ring"
          className="pointer-events-none fixed z-40 rounded-xl border-2 border-primary ring-4 ring-primary/25 transition-all duration-300 ease-ease-craft"
          style={{
            top: Math.max(4, targetRect.top - 4),
            left: Math.max(4, targetRect.left - 4),
            width: targetRect.width + 8,
            height: targetRect.height + 8,
          }}
        >
          <span
            className={[
              'absolute left-0 inline-flex items-center gap-1 rounded-md bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground shadow whitespace-nowrap',
              targetRect.top > 40 ? '-top-7' : '-bottom-7',
            ].join(' ')}
          >
            <MousePointerClick className="h-3 w-3" aria-hidden="true" />
            <span>{targetRect.label}</span>
          </span>
        </div>
      ) : null}

      <div
        role="dialog"
        aria-modal="false"
        aria-label={`Guided Tour step ${safeIndex + 1} of ${GUIDED_TOUR_STEPS.length}`}
        className="fixed bottom-4 right-4 left-4 sm:left-auto z-50 sm:w-[460px] rounded-2xl border border-primary bg-surface p-4 shadow-lg transition-transform duration-300 ease-ease-craft"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-primary">
            <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Interactive Tour · Step {safeIndex + 1} of {GUIDED_TOUR_STEPS.length} ({step.routeLabel})
            </span>
          </div>
          <div className="flex items-center gap-2">
            {stepAlreadySatisfied ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-semibold text-success">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                <span>Tried</span>
              </span>
            ) : (
              <span className="rounded-full bg-subtle px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                Highlighted live
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close guided tour"
              className="rounded-lg p-1 text-text-secondary hover:bg-subtle hover:text-text-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Interactive Step Tabs: hover to preview route/control, click to jump & spotlight */}
        <div
          role="tablist"
          aria-label="Guided tour step tabs"
          className="mt-2.5 flex flex-wrap gap-1"
        >
          {GUIDED_TOUR_STEPS.map((s, idx) => {
            const active = idx === safeIndex;
            const done =
              Boolean(interactedStepIds[s.id]) ||
              (s.id === 'samples' && queue.documents.length > 0) ||
              (s.id === 'ocr-switch' && ocr.pages.length > 0);
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Jump to step ${idx + 1}: ${s.shortLabel}`}
                onMouseEnter={() => setHoveredStepIdx(idx)}
                onMouseLeave={() => setHoveredStepIdx(null)}
                onFocus={() => setHoveredStepIdx(idx)}
                onBlur={() => setHoveredStepIdx(null)}
                onClick={() => onChangeStep(idx)}
                className={[
                  'rounded-md border px-2 py-1 text-[11px] font-medium transition-colors',
                  active
                    ? 'border-primary bg-primary text-primary-foreground font-semibold'
                    : done
                      ? 'border-success/40 bg-success/10 text-success hover:border-primary'
                      : 'border-border bg-canvas text-text-secondary hover:border-primary hover:text-text-primary',
                ].join(' ')}
              >
                {idx + 1}. {s.shortLabel}
              </button>
            );
          })}
        </div>

        {hoveredStep && hoveredStep.id !== step.id ? (
          <p className="m-0 mt-1.5 text-[11px] font-medium text-primary">
            Preview tab: {hoveredStep.routeLabel} · Spotlight on {hoveredStep.targetLabel}
          </p>
        ) : null}

        <h3 className="m-0 mt-2.5 text-base font-semibold text-text-primary [text-wrap:balance]">
          {step.title}
        </h3>
        <p className="m-0 mt-1.5 text-xs text-text-secondary leading-relaxed [text-wrap:pretty]">
          {step.description}
        </p>

        <div className="mt-2.5 rounded-lg border border-border bg-canvas px-3 py-2 text-[11px] text-text-primary">
          <strong className="font-semibold text-primary">
            How this {step.controlKind} works:{' '}
          </strong>
          <span>{step.howControlWorks}</span>
        </div>

        {/* Live Interactive Sandbox Switch / Action inside the Tour */}
        {step.id === 'samples' ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleStepInteractiveAction()}
            >
              <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Try sample receipts now</span>
            </Button>
          </div>
        ) : null}

        {step.id === 'ocr-switch' || (step.id === 'source-box' && ocr.pages.length === 0) ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={ocr.status === 'running'}
              onClick={() => void handleStepInteractiveAction()}
            >
              <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>
                {!queue.selectedDocument
                  ? 'Load sample receipts first'
                  : ocr.status === 'running'
                    ? 'Running OCR...'
                    : 'Run adaptive OCR on active sample'}
              </span>
            </Button>
          </div>
        ) : null}

        {step.id === 'tax-switch' ? (
          <div className="mt-2.5 flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5" aria-label="Interactive Tax rule switcher">
              <span className="text-[11px] font-medium text-text-secondary">Try switching:</span>
              {TAX_MODE_CYCLE.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    extraction.setTaxMode(mode);
                    markInteracted('tax-switch');
                    setTourActionFeedback(`Tax rule switched live to "${mode}".`);
                  }}
                  className={[
                    'rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize transition-colors',
                    extraction.taxMode === mode
                      ? 'border-primary bg-primary text-primary-foreground font-semibold'
                      : 'border-border bg-canvas text-text-secondary hover:border-primary hover:text-text-primary',
                  ].join(' ')}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {step.id === 'reconcile-tab' ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleStepInteractiveAction()}
            >
              <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Load sample bank CSV &amp; map columns</span>
            </Button>
          </div>
        ) : null}

        {step.id === 'theme-switch' ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleStepInteractiveAction()}
            >
              <SunMoon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Switch to {theme === 'light' ? 'Dark' : 'Light'} theme live</span>
            </Button>
          </div>
        ) : null}

        {tourActionFeedback ? (
          <p role="status" aria-live="polite" className="m-0 mt-2 text-[11px] font-medium text-success">
            {tourActionFeedback}
          </p>
        ) : null}

        <p className="m-0 mt-2 text-[11px] text-text-secondary">{step.highlightTip}</p>

        <div className="mt-3 flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>
            <span>Skip tour</span>
          </Button>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={isFirst}
              onClick={() => onChangeStep(safeIndex - 1)}
            >
              <span>Back</span>
            </Button>
            {isLast ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  navigate('/');
                  onClose();
                }}
              >
                <span>Finish &amp; start scanning</span>
              </Button>
            ) : (
              <Button variant="primary" size="sm" onClick={() => onChangeStep(safeIndex + 1)}>
                <span>Next step</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
