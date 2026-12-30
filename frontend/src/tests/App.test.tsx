import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../App';
import { getPublicEnv } from '../types/env';

describe('ProofLens AI Foundation App', () => {
  it('renders home headline and primary navigation links', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /trust every number/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Scan' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Reconcile' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Benchmarks' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Documentation' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Feedback' })).toBeInTheDocument();
  });

  it('toggles light and dark theme class cleanly', () => {
    render(<App />);
    const toggle = screen.getByRole('button', { name: /switch to dark theme/i });
    fireEvent.click(toggle);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /switch to light theme/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('navigates to Benchmarks and Reconcile pages', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('link', { name: 'Benchmarks' }));
    expect(await screen.findByRole('heading', { name: /public evaluation benchmarks/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Reconcile' }));
    expect(await screen.findByRole('heading', { name: /transaction reconciliation/i })).toBeInTheDocument();
  });

  it('provides safe defaults for public env config', () => {
    const env = getPublicEnv();
    expect(env.VITE_APP_VERSION.length).toBeGreaterThan(0);
  });
});
