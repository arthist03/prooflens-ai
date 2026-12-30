import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BenchmarksPage } from '../pages/BenchmarksPage';

describe('BenchmarksPage data loading', () => {
  it('renders verified static benchmark JSON when backend API is unavailable', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/api/v1/benchmarks')) {
        throw new Error('Backend offline');
      }
      return new Response(
        JSON.stringify({
          generated_at: '2026-12-30T10:00:00Z',
          research_question: 'Can calibrated confidence reduce incorrect acceptances?',
          dataset: {
            dataset_version: 'corpus_optical_v1',
            seed: 20261230,
            total_documents: 360,
            merchant_templates: 36,
            splits: { train: 230, val: 50, test: 80 },
            checksum_sha256: 'abc12345',
          },
          experiments: [
            {
              experiment: 'Exp E: Calibrated Gradient Boosting',
              model_type: 'calibrated_hgb_sigmoid',
              train_ms: 42.1,
              inference_ms_total: 1.4,
              macro_f1: 0.9125,
              roc_auc: 0.951,
              brier_score: 0.0612,
              ece: 0.031,
              selective_accuracy: 0.96,
              incorrect_acceptance_rate: 0.04,
            },
          ],
          limitations: ['Requires further real paper validation.'],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    render(<BenchmarksPage />);
    await waitFor(() => {
      expect(screen.getByText('Exp E: Calibrated Gradient Boosting')).toBeInTheDocument();
    });
    expect(screen.getByText('corpus_optical_v1')).toBeInTheDocument();
    expect(screen.getByText('96.0%')).toBeInTheDocument();
    fetchSpy.mockRestore();
  });
});
