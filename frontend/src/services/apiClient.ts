import { getPublicEnv } from '../types/env';

export interface FeedbackSubmission {
  rating: number;
  category:
    | 'ocr_accuracy'
    | 'arithmetic_verification'
    | 'duplicate_detection'
    | 'transaction_reconciliation'
    | 'export_or_privacy'
    | 'ui_ux'
    | 'other';
  comment?: string;
  consent_acknowledged: boolean;
}

export interface FeedbackSummaryPayload {
  total_count: number;
  mean_rating: number | null;
  by_category: Record<string, number>;
  items: Array<{
    id: number;
    rating: number;
    category: string;
    comment: string | null;
    app_version: string;
    created_at: string;
  }>;
}

function getApiBase(): string {
  return (getPublicEnv().VITE_API_BASE_URL ?? '').replace(/\/$/, '');
}

export async function fetchFeedbackSummary(): Promise<FeedbackSummaryPayload | null> {
  try {
    const res = await fetch(`${getApiBase()}/api/v1/feedback/summary`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    return (await res.json()) as FeedbackSummaryPayload;
  } catch {
    return null;
  }
}

export async function submitFeedbackToApi(
  payload: FeedbackSubmission,
): Promise<{ ok: true; id: number } | { ok: false; offline: boolean; message: string }> {
  try {
    const res = await fetch(`${getApiBase()}/api/v1/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = (await res.json()) as { id: number };
      return { ok: true, id: data.id };
    }
    const errBody = (await res.json().catch(() => null)) as {
      error?: { message?: string };
    } | null;
    return {
      ok: false,
      offline: false,
      message: errBody?.error?.message ?? `Server responded with status ${res.status}.`,
    };
  } catch {
    return {
      ok: false,
      offline: true,
      message:
        'Mode B backend API is not reachable right now. Feedback draft saved locally inside your browser only.',
    };
  }
}

export async function fetchBenchmarksFromApi(): Promise<{
  source: string;
  cache_status?: string;
  dataset?: Record<string, unknown> | null;
  experiments: Array<Record<string, unknown>>;
} | null> {
  try {
    const res = await fetch(`${getApiBase()}/api/v1/benchmarks`);
    if (!res.ok) return null;
    return (await res.json()) as {
      source: string;
      cache_status?: string;
      dataset?: Record<string, unknown> | null;
      experiments: Array<Record<string, unknown>>;
    };
  } catch {
    return null;
  }
}
