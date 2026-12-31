import { MessageSquareHeart, ShieldCheck, Star, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { StatusBanner } from '../components/ui/StatusBanner';
import {
  fetchFeedbackSummary,
  submitFeedbackToApi,
  type FeedbackSubmission,
  type FeedbackSummaryPayload,
} from '../services/apiClient';

const LOCAL_DRAFTS_KEY = 'prooflens_local_feedback_drafts';

const CATEGORY_OPTIONS: Array<{ value: FeedbackSubmission['category']; label: string }> = [
  { value: 'ocr_accuracy', label: 'OCR accuracy & layout' },
  { value: 'arithmetic_verification', label: 'Expense audit & tax verification' },
  { value: 'duplicate_detection', label: 'Duplicate document detection' },
  { value: 'transaction_reconciliation', label: 'Bank CSV reconciliation' },
  { value: 'export_or_privacy', label: 'Exports & privacy controls' },
  { value: 'ui_ux', label: 'UI, mobile & accessibility' },
  { value: 'other', label: 'Other / general' },
];

export function FeedbackPage() {
  const [rating, setRating] = useState(5);
  const [category, setCategory] =
    useState<FeedbackSubmission['category']>('arithmetic_verification');
  const [comment, setComment] = useState('');
  const [consent, setConsent] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{
    tone: 'success' | 'warning' | 'error';
    title: string;
    message: string;
  } | null>(null);
  const [apiSummary, setApiSummary] = useState<FeedbackSummaryPayload | null>(null);
  const [localDrafts, setLocalDrafts] = useState<Array<FeedbackSubmission & { savedAt: string }>>(
    () => {
      try {
        const raw = window.localStorage.getItem(LOCAL_DRAFTS_KEY);
        return raw ? (JSON.parse(raw) as Array<FeedbackSubmission & { savedAt: string }>) : [];
      } catch {
        return [];
      }
    },
  );

  useEffect(() => {
    void fetchFeedbackSummary().then((res) => {
      if (res) setApiSummary(res);
    });
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!consent) {
      setStatusNotice({
        tone: 'warning',
        title: 'Consent required before sending',
        message: 'Check the consent box confirming no personal financial details are included.',
      });
      return;
    }

    setSubmitting(true);
    setStatusNotice(null);
    const payload: FeedbackSubmission = {
      rating,
      category,
      comment: comment.trim() || undefined,
      consent_acknowledged: true,
    };

    const res = await submitFeedbackToApi(payload);
    setSubmitting(false);

    if (res.ok) {
      setComment('');
      setStatusNotice({
        tone: 'success',
        title: `Feedback #${res.id} recorded`,
        message: 'Thank you for helping improve ProofLens AI accuracy.',
      });
      const updated = await fetchFeedbackSummary();
      if (updated) setApiSummary(updated);
      return;
    }

    if (res.offline) {
      const next = [{ ...payload, savedAt: new Date().toISOString() }, ...localDrafts].slice(0, 20);
      setLocalDrafts(next);
      try {
        window.localStorage.setItem(LOCAL_DRAFTS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      setComment('');
      setStatusNotice({
        tone: 'warning',
        title: 'Saved locally (Mode A standalone)',
        message: res.message,
      });
    } else {
      setStatusNotice({
        tone: 'error',
        title: 'Feedback could not be submitted',
        message: res.message,
      });
    }
  };

  const clearLocalDrafts = () => {
    setLocalDrafts([]);
    try {
      window.localStorage.removeItem(LOCAL_DRAFTS_KEY);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2 pt-2">
        <h1 className="m-0 text-3xl font-semibold [text-wrap:balance]">Anonymous feedback</h1>
        <p className="m-0 max-w-[680px] text-sm text-text-secondary [text-wrap:pretty]">
          Share accuracy feedback or bug reports without an account or email address. Never paste receipt text, IBANs, or card numbers.
        </p>
      </section>

      {statusNotice ? (
        <StatusBanner tone={statusNotice.tone} title={statusNotice.title}>
          {statusNotice.message}
        </StatusBanner>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7 p-4">
          <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <MessageSquareHeart className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Rate your experience</span>
            </div>

            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Rating out of 5">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={rating === value}
                  onClick={() => setRating(value)}
                  className={[
                    'inline-flex min-h-[40px] items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold',
                    rating === value
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-canvas text-text-primary hover:bg-subtle',
                  ].join(' ')}
                >
                  <Star className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{value}</span>
                </button>
              ))}
            </div>

            <label className="flex flex-col gap-1 text-xs">
              <span className="font-medium text-text-secondary">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FeedbackSubmission['category'])}
                className="rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-text-primary"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs">
              <span className="font-medium text-text-secondary">
                Optional comments (no emails, card numbers, or receipt contents)
              </span>
              <textarea
                rows={4}
                maxLength={1000}
                value={comment}
                placeholder="Tell us what worked cleanly or where OCR/verification struggled..."
                onChange={(e) => setComment(e.target.value)}
                className="w-full rounded-lg border border-border bg-canvas p-2.5 text-xs text-text-primary"
              />
            </label>

            <label className="flex items-start gap-2 text-xs text-text-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                <ShieldCheck className="inline h-3.5 w-3.5 text-success mr-1" aria-hidden="true" />
                I confirm my feedback contains zero personal financial documents or secrets.
              </span>
            </label>

            <div>
              <Button variant="primary" size="md" type="submit" disabled={submitting}>
                <span>{submitting ? 'Submitting...' : 'Submit anonymous feedback'}</span>
              </Button>
            </div>
          </form>
        </Card>

        <Card className="lg:col-span-5 p-4 flex flex-col gap-3">
          <h2 className="m-0 text-sm font-semibold">Recorded feedback summary</h2>

          {apiSummary ? (
            <div className="flex flex-col gap-2 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-border bg-canvas p-2.5">
                  <div className="text-text-secondary">Total submissions</div>
                  <div className="mt-1 font-mono text-lg font-semibold tabular-nums">
                    {apiSummary.total_count}
                  </div>
                </div>
                <div className="rounded-lg border border-border bg-canvas p-2.5">
                  <div className="text-text-secondary">Mean rating</div>
                  <div className="mt-1 font-mono text-lg font-semibold tabular-nums">
                    {apiSummary.mean_rating ?? '-'}
                  </div>
                </div>
              </div>
              {apiSummary.items.length > 0 ? (
                <ul className="m-0 list-none p-0 flex flex-col gap-1.5">
                  {apiSummary.items.slice(0, 5).map((item) => (
                    <li key={item.id} className="rounded border border-border bg-canvas p-2">
                      <div className="font-semibold">
                        {item.rating}/5 · {item.category}
                      </div>
                      {item.comment ? <p className="m-0 mt-1 text-text-secondary">{item.comment}</p> : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="m-0 text-text-secondary">No database submissions recorded yet.</p>
              )}
            </div>
          ) : (
            <p className="m-0 text-xs text-text-secondary">
              Connect Mode B FastAPI backend to aggregate global submissions; standalone Mode A stores drafts locally below.
            </p>
          )}

          {localDrafts.length > 0 ? (
            <div className="rounded-lg border border-border bg-canvas p-3 flex flex-col gap-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Local drafts ({localDrafts.length})</span>
                <Button variant="ghost" size="sm" onClick={clearLocalDrafts}>
                  <Trash2 className="h-3.5 w-3.5 text-error" aria-hidden="true" />
                  <span>Clear drafts</span>
                </Button>
              </div>
              <ul className="m-0 list-none p-0 flex flex-col gap-1">
                {localDrafts.map((d, i) => (
                  <li key={`${d.savedAt}_${i}`} className="text-text-secondary">
                    {d.rating}/5 ({d.category}) {d.comment ? `- ${d.comment}` : ''}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
