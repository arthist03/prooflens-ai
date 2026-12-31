import { fireEvent, render, screen } from '@testing-library/react';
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

  it('previews hovered tabs, runs live switches, and navigates cleanly across routes', async () => {
    render(<App />);
    expect(screen.getByRole('dialog', { name: /guided tour step 1/i })).toBeInTheDocument();

    // Hovering an interactive step tab displays a preview hint of that route & control
    const reconcileTab = screen.getByRole('tab', { name: /jump to step 6: reconcile/i });
    fireEvent.mouseEnter(reconcileTab);
    expect(screen.getByText(/preview tab: reconcile workspace/i)).toBeInTheDocument();
    fireEvent.mouseLeave(reconcileTab);

    // Jump straight to step 4 (Tax Switch) and exercise live tax rule switching
    fireEvent.click(screen.getByRole('tab', { name: /jump to step 4: tax switch/i }));
    expect(screen.getByRole('dialog', { name: /guided tour step 4/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^exclusive$/i }));
    expect(screen.getByText(/tax rule switched live to "exclusive"/i)).toBeInTheDocument();
    expect(screen.getByText(/^tried$/i)).toBeInTheDocument();

    // Jump to step 6 (Reconcile) via interactive step tab and trigger live sample CSV import
    fireEvent.click(reconcileTab);
    expect(screen.getByRole('dialog', { name: /guided tour step 6/i })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: /transaction reconciliation/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /load sample bank csv/i }));
    expect(await screen.findByText(/parsed 3 transactions/i)).toBeInTheDocument();

    // Jump to step 8 (Theme) and toggle Dark/Light theme live
    fireEvent.click(screen.getByRole('tab', { name: /jump to step 8: theme/i }));
    expect(screen.getByRole('dialog', { name: /guided tour step 8/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /switch to dark theme live/i }));
    expect(screen.getByText(/switched theme to dark mode/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /close guided tour/i }));
    expect(screen.queryByRole('dialog', { name: /guided tour/i })).not.toBeInTheDocument();
  });

  it('supports sequential Next step navigation from step 1 to step 6 (/reconcile)', async () => {
    render(<App />);

    for (let i = 0; i < 5; i++) {
      fireEvent.click(screen.getByRole('button', { name: /next step/i }));
    }
    expect(screen.getByRole('dialog', { name: /guided tour step 6/i })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: /transaction reconciliation/i })).toBeInTheDocument();
  });
});
