import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../App';
import { TOUR_DISMISSED_STORAGE_KEY } from '../services/localHistoryStore';

describe('Interactive Guided Tour across routes and switches', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/');
    window.localStorage.removeItem(TOUR_DISMISSED_STORAGE_KEY);
  });

  it('auto-starts on first visit, remembers dismissal across reloads, and reopens manually', () => {
    const firstRender = render(<App />);
    expect(screen.getByRole('dialog', { name: /guided tour step 1/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /close guided tour/i }));
    expect(screen.queryByRole('dialog', { name: /guided tour/i })).not.toBeInTheDocument();
    expect(window.localStorage.getItem(TOUR_DISMISSED_STORAGE_KEY)).toBe('true');

    firstRender.unmount();

    render(<App />);
    expect(screen.queryByRole('dialog', { name: /guided tour/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /start guided tour/i }));
    expect(screen.getByRole('dialog', { name: /guided tour step 1/i })).toBeInTheDocument();
  });

  it('runs live switches across steps and navigates via dot tabs', async () => {
    render(<App />);
    expect(screen.getByRole('dialog', { name: /guided tour step 1/i })).toBeInTheDocument();

    // Jump straight to step 4 (Tax switch) via progress dot
    fireEvent.click(screen.getByRole('tab', { name: /go to step 4/i }));
    expect(screen.getByRole('dialog', { name: /guided tour step 4/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^exclusive$/i }));
    expect(screen.getByText(/tax mode: exclusive/i)).toBeInTheDocument();
    expect(screen.getByText(/^done$/i)).toBeInTheDocument();

    // Jump to step 6 (Reconcile) and trigger sample bank CSV import
    fireEvent.click(screen.getByRole('tab', { name: /go to step 6/i }));
    expect(screen.getByRole('dialog', { name: /guided tour step 6/i })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: /transaction reconciliation/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /load sample csv/i }));
    expect(await screen.findByText(/parsed 3 transactions/i)).toBeInTheDocument();

    // Jump to step 8 (Theme) and toggle Dark/Light theme live
    fireEvent.click(screen.getByRole('tab', { name: /go to step 8/i }));
    const step8Dialog = screen.getByRole('dialog', { name: /guided tour step 8/i });
    fireEvent.click(within(step8Dialog).getByRole('button', { name: /switch to dark/i }));
    expect(screen.getByText(/switched to dark mode/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /close guided tour/i }));
    expect(screen.queryByRole('dialog', { name: /guided tour/i })).not.toBeInTheDocument();
  });

  it('supports sequential Next navigation from step 1 to step 6 (/reconcile)', async () => {
    render(<App />);

    for (let i = 0; i < 5; i++) {
      fireEvent.click(screen.getByRole('button', { name: /^next$/i }));
    }
    expect(screen.getByRole('dialog', { name: /guided tour step 6/i })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: /transaction reconciliation/i })).toBeInTheDocument();
  });
});
