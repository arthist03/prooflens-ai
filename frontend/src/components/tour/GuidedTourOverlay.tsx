import { CheckCircle2, Sparkles, SunMoon, X } from 'lucide-react';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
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

  const [interactedStepIds, setInteractedStepIds] = useState<Record<string, boolean>>({});
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [actionStatus, setActionStatus] = useState<string | null>(null);

  const markInteracted = useCallback((stepId: string) => {
    setInteractedStepIds((prev) => (prev[stepId] ? prev : { ...prev, [stepId]: true }));
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setActionStatus(null);
    if (window.location.pathname !== step.route) {
      navigate(step.route);
    }
  }, [isOpen, step.route, step.id, navigate]);

  useEffect(() => {
    if (!isOpen) {
      setTargetRect(null);
      return;
    }

    let cancelled = false;
    let attachedEl: Element | null = null;
    const handleDirectInteraction = () => markInteracted(step.id);

    const findTarget = (): Element | null => {
      const primary = document.querySelector(`[data-tour-id="${step.targetId}"]`);
      if (primary) return primary;
      if (step.fallbackTargetId) {
        return document.querySelector(`[data-tour-id="${step.fallbackTargetId}"]`);
      }
      return null;
    };

    const syncTargetRect = () => {
      if (cancelled) return;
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
        setTargetRect((prev) => (prev === null ? prev : null));
        return;
      }

      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        setTargetRect((prev) => (prev === null ? prev : null));
        return;
      }

      setTargetRect((prev) => {
        if (
          prev &&
          prev.top === rect.top &&
          prev.left === rect.left &&
          prev.width === rect.width &&
          prev.height === rect.height
        ) {
          return prev;
        }
        return {
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height,
        };
      });
    };

    const scrollAndMeasure = () => {
      if (cancelled) return;
      const el = findTarget();
      if (el && typeof (el as HTMLElement).scrollIntoView === 'function') {
        try {
          (el as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'center' });
        } catch {
          // Ignore in headless test environments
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
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncTargetRect);
      window.removeEventListener('scroll', syncTargetRect, true);
      observer?.disconnect();
      if (attachedEl) {
        attachedEl.removeEventListener('click', handleDirectInteraction);
        attachedEl.removeEventListener('change', handleDirectInteraction);
      }
    };
  }, [isOpen, step.id, step.targetId, step.fallbackTargetId, markInteracted]);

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

  const stepTried =
    Boolean(interactedStepIds[step.id]) ||
    (step.id === 'samples' && queue.documents.length > 0) ||
    (step.id === 'ocr-switch' && ocr.pages.length > 0);

  const handleAction = async () => {
    if (step.id === 'samples') {
      await queue.loadSampleDocuments();
      markInteracted('samples');
      setActionStatus('Sample receipts loaded');
      return;
    }
    if (step.id === 'ocr-switch' || step.id === 'source-box') {
      if (!queue.selectedDocument) {
        await queue.loadSampleDocuments();
        markInteracted('samples');
        setActionStatus('Samples loaded');
        return;
      }
      if (ocr.status !== 'running') {
        markInteracted(step.id);
        setActionStatus('OCR started');
        await ocr.runOcrOnDocument(queue.selectedDocument, 'adaptive');
      }
      return;
    }
    if (step.id === 'reconcile-tab') {
      window.dispatchEvent(new CustomEvent('prooflens:load-sample-csv'));
      markInteracted('reconcile-tab');
      setActionStatus('Sample CSV loaded');
      return;
    }
    if (step.id === 'theme-switch') {
      toggleTheme();
      markInteracted('theme-switch');
      setActionStatus(`Switched to ${theme === 'light' ? 'dark' : 'light'} mode`);
    }
  };

  // Compute sleek SaaS-style popover anchor beside target element when viewport rects exist
  let popoverStyle: CSSProperties | undefined;
  if (targetRect && typeof window !== 'undefined' && window.innerWidth >= 640) {
    const cardW = 340;
    const estH = 215;
    const pad = 16;
    const spaceBelow = window.innerHeight - (targetRect.top + targetRect.height);
    const top =
      spaceBelow >= estH + 18
        ? Math.min(window.innerHeight - estH - pad, targetRect.top + targetRect.height + 12)
        : Math.max(pad, targetRect.top - estH - 12);
    const left = Math.min(
      Math.max(pad, targetRect.left),
      window.innerWidth - cardW - pad,
    );
    popoverStyle = { top, left, width: cardW };
  }

  return (
    <>
      {targetRect ? (
        <div
          aria-hidden="true"
          data-testid="tour-spotlight-ring"
          className="pointer-events-none fixed z-40 rounded-xl border-2 border-primary ring-4 ring-primary/20 transition-all duration-300 ease-ease-craft"
          style={{
            top: Math.max(4, targetRect.top - 4),
            left: Math.max(4, targetRect.left - 4),
            width:
              typeof window !== 'undefined'
                ? Math.min(targetRect.width + 8, Math.max(32, window.innerWidth - Math.max(4, targetRect.left - 4) - 4))
                : targetRect.width + 8,
            height: targetRect.height + 8,
          }}
        />
      ) : null}

      <div
        role="dialog"
        aria-modal="false"
        aria-label={`Guided Tour step ${safeIndex + 1} of ${GUIDED_TOUR_STEPS.length}`}
        style={popoverStyle}
        className={[
          'fixed z-50 rounded-2xl border border-border bg-surface p-4 shadow-xl transition-all duration-300 ease-ease-craft',
          popoverStyle ? '' : 'bottom-4 right-4 left-4 sm:left-auto sm:w-[340px]',
        ].join(' ')}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-text-secondary">
            <span className="font-semibold text-text-primary tabular-nums">
              {safeIndex + 1} of {GUIDED_TOUR_STEPS.length}
            </span>
            <span>·</span>
            <span>{step.routeLabel}</span>
            {stepTried ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-1.5 py-0.5 text-[11px] font-medium text-success">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                <span>Done</span>
              </span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guided tour"
            className="rounded-lg p-1 text-text-secondary hover:bg-subtle hover:text-text-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <h3 className="m-0 mt-2 text-sm font-semibold text-text-primary [text-wrap:balance]">
          {step.title}
        </h3>
        <p className="m-0 mt-1 text-xs text-text-secondary leading-relaxed [text-wrap:pretty]">
          {step.description}
        </p>

        {step.id === 'samples' ? (
          <div className="mt-2.5">
            <Button variant="secondary" size="sm" onClick={() => void handleAction()}>
              <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Try sample</span>
            </Button>
          </div>
        ) : null}

        {step.id === 'ocr-switch' || (step.id === 'source-box' && ocr.pages.length === 0) ? (
          <div className="mt-2.5">
            <Button
              variant="secondary"
              size="sm"
              disabled={ocr.status === 'running'}
              onClick={() => void handleAction()}
            >
              <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>
                {!queue.selectedDocument
                  ? 'Load sample first'
                  : ocr.status === 'running'
                    ? 'Running...'
                    : 'Run OCR'}
              </span>
            </Button>
          </div>
        ) : null}

        {step.id === 'tax-switch' ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5" aria-label="Tax mode switch">
            {TAX_MODE_CYCLE.map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  extraction.setTaxMode(mode);
                  markInteracted('tax-switch');
                  setActionStatus(`Tax mode: ${mode}`);
                }}
                className={[
                  'rounded-md border px-2 py-1 text-[11px] font-medium capitalize transition-colors',
                  extraction.taxMode === mode
                    ? 'border-primary bg-primary text-primary-foreground font-semibold'
                    : 'border-border bg-canvas text-text-secondary hover:border-primary hover:text-text-primary',
                ].join(' ')}
              >
                {mode}
              </button>
            ))}
          </div>
        ) : null}

        {step.id === 'reconcile-tab' ? (
          <div className="mt-2.5">
            <Button variant="secondary" size="sm" onClick={() => void handleAction()}>
              <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Load sample CSV</span>
            </Button>
          </div>
        ) : null}

        {step.id === 'theme-switch' ? (
          <div className="mt-2.5">
            <Button variant="secondary" size="sm" onClick={() => void handleAction()}>
              <SunMoon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Switch to {theme === 'light' ? 'Dark' : 'Light'}</span>
            </Button>
          </div>
        ) : null}

        {actionStatus ? (
          <p role="status" aria-live="polite" className="m-0 mt-1.5 text-[11px] font-medium text-success">
            {actionStatus}
          </p>
        ) : null}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-medium text-text-secondary hover:text-text-primary"
            >
              Skip
            </button>
            <div className="flex items-center gap-1" role="tablist" aria-label="Tour steps">
              {GUIDED_TOUR_STEPS.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === safeIndex}
                  aria-label={`Go to step ${idx + 1}: ${s.title}`}
                  onClick={() => onChangeStep(idx)}
                  className={[
                    'h-1.5 rounded-full transition-all',
                    idx === safeIndex ? 'w-4 bg-primary' : 'w-1.5 bg-border hover:bg-text-secondary',
                  ].join(' ')}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {!isFirst ? (
              <Button variant="ghost" size="sm" onClick={() => onChangeStep(safeIndex - 1)}>
                <span>Back</span>
              </Button>
            ) : null}
            {isLast ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  navigate('/');
                  onClose();
                }}
              >
                <span>Done</span>
              </Button>
            ) : (
              <Button variant="primary" size="sm" onClick={() => onChangeStep(safeIndex + 1)}>
                <span>Next</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
