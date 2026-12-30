import { Compass, X } from 'lucide-react';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../ui/Button';
import { GUIDED_TOUR_STEPS } from './tourSteps';

interface GuidedTourOverlayProps {
  isOpen: boolean;
  stepIndex: number;
  onClose: () => void;
  onChangeStep: (nextIndex: number) => void;
}

export function GuidedTourOverlay({
  isOpen,
  stepIndex,
  onClose,
  onChangeStep,
}: GuidedTourOverlayProps) {
  const navigate = useNavigate();
  const safeIndex = Math.min(Math.max(0, stepIndex), GUIDED_TOUR_STEPS.length - 1);
  const step = GUIDED_TOUR_STEPS[safeIndex]!;

  useEffect(() => {
    if (!isOpen) return;
    navigate(step.route);
  }, [isOpen, step.route, navigate]);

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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Guided Tour step ${safeIndex + 1} of ${GUIDED_TOUR_STEPS.length}`}
      className="fixed bottom-4 right-4 left-4 sm:left-auto z-50 sm:w-[440px] rounded-2xl border border-primary bg-surface p-4 shadow-lg transition-transform duration-300 ease-ease-craft"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-primary">
          <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Guided Tour · Step {safeIndex + 1} of {GUIDED_TOUR_STEPS.length} ({step.routeLabel})
          </span>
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

      <h3 className="m-0 mt-2 text-base font-semibold text-text-primary [text-wrap:balance]">
        {step.title}
      </h3>
      <p className="m-0 mt-1.5 text-xs text-text-secondary leading-relaxed [text-wrap:pretty]">
        {step.description}
      </p>

      <div className="mt-3 rounded-lg border border-border bg-canvas px-3 py-2 text-[11px] text-text-primary">
        {step.highlightTip}
      </div>

      <div className="mt-3 flex items-center gap-1">
        {GUIDED_TOUR_STEPS.map((s, idx) => (
          <button
            key={s.title}
            type="button"
            aria-label={`Jump to step ${idx + 1}`}
            onClick={() => onChangeStep(idx)}
            className={[
              'h-1.5 flex-1 rounded-full transition-colors',
              idx === safeIndex ? 'bg-primary' : idx < safeIndex ? 'bg-primary/40' : 'bg-subtle',
            ].join(' ')}
          />
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between gap-2">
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
  );
}
