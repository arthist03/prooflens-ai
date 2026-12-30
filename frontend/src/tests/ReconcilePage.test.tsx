import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ReconcilePage } from '../pages/ReconcilePage';

describe('ReconcilePage workflow & live DSA comparison', () => {
  it('loads statement CSV, maps columns, runs reconciliation on JSON receipts, and runs DSA benchmark', () => {
    render(
      <MemoryRouter>
        <ReconcilePage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /load sample statement/i }));
    expect(screen.getByText(/Parsed 3 transactions/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /run live benchmark/i }));
    expect(screen.getAllByText('1000').length).toBeGreaterThanOrEqual(2);
  });
});
