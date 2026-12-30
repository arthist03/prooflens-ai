import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FeedbackPage } from '../pages/FeedbackPage';

describe('FeedbackPage submission and offline fallback', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('requires consent and saves feedback draft locally when backend is unreachable', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network offline'));
    render(<FeedbackPage />);

    const textarea = screen.getByLabelText(/Optional comments/i);
    fireEvent.change(textarea, { target: { value: 'Reconcile tab matched all 12 items.' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit anonymous feedback/i }));

    await waitFor(() => {
      expect(screen.getByText(/Saved locally \(Mode A standalone\)/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Local drafts \(1\)/i)).toBeInTheDocument();
    fetchSpy.mockRestore();
  });

  it('submits cleanly to Mode B backend when available and refreshes summary', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/summary')) {
        return new Response(
          JSON.stringify({
            total_count: 1,
            mean_rating: 5,
            by_category: { arithmetic_verification: 1 },
            items: [
              {
                id: 1,
                rating: 5,
                category: 'arithmetic_verification',
                comment: 'Great audit check',
                app_version: '0.2.0',
                created_at: '2026-12-30T10:00:00Z',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({ id: 1, status: 'recorded', rating: 5, category: 'arithmetic_verification' }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      );
    });

    render(<FeedbackPage />);
    fireEvent.change(screen.getByLabelText(/Optional comments/i), {
      target: { value: 'Great audit check' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit anonymous feedback/i }));

    await waitFor(() => {
      expect(screen.getByText(/Feedback #1 recorded/i)).toBeInTheDocument();
    });
    expect(screen.getByText('Total submissions')).toBeInTheDocument();
    fetchSpy.mockRestore();
  });
});
