import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../App';

describe('Interactive Guided Tour across routes', () => {
  it('opens from header button, navigates through steps cleanly, and closes cleanly', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /start guided tour/i }));
    expect(screen.getByRole('dialog', { name: /guided tour step 1/i })).toBeInTheDocument();

    // Advance cleanly through to step 6 (/reconcile)
    for (let i = 0; i < 5; i++) {
      fireEvent.click(screen.getByRole('button', { name: /next step/i }));
    }
    expect(screen.getByRole('dialog', { name: /guided tour step 6/i })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: /transaction reconciliation/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /close guided tour/i }));
    expect(screen.queryByRole('dialog', { name: /guided tour/i })).not.toBeInTheDocument();
  });
});
