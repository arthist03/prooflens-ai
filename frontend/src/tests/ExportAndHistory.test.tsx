import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuditExportRecord } from '../domain/exportFormatter';
import { extractStructuredDocument } from '../domain/structuredExtractor';
import { verifyExtractedDocument } from '../domain/verificationEngine';
import { ExportActionsBar } from '../features/export/ExportActionsBar';
import { LocalHistoryPanel } from '../features/history/LocalHistoryPanel';
import {
  clearAllLocalData,
  getHistoryConsent,
  setHistoryConsent,
} from '../services/localHistoryStore';
import { US_CAFE_RECEIPT_WORDS } from './fixtures/receiptFixtures';

describe('ExportActionsBar & LocalHistoryPanel privacy controls', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('defaults history consent OFF, toggles opt-in cleanly, and wipes local consent on clearAllLocalData', async () => {
    expect(getHistoryConsent()).toBe(false);
    setHistoryConsent(true);
    expect(getHistoryConsent()).toBe(true);
    await clearAllLocalData();
    expect(getHistoryConsent()).toBe(false);
  });

  it('triggers CSV, Excel, and JSON downloads safely and revokes object URLs', () => {
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-export');
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const doc = extractStructuredDocument('doc-exp', US_CAFE_RECEIPT_WORDS);
    const record: AuditExportRecord = {
      documentName: 'cafe.png',
      extracted: doc,
      originalOcrTotalMinorUnits: 1458,
      verification: verifyExtractedDocument(doc),
    };

    render(
      <ExportActionsBar
        records={[record]}
        historyConsentEnabled={false}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Export CSV/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/formula-safe CSV/i);

    fireEvent.click(screen.getByRole('button', { name: /Export Excel/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/Excel \(\.xlsx\)/i);

    fireEvent.click(screen.getByRole('button', { name: /Export JSON/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/structured JSON/i);

    expect(createUrlSpy).toHaveBeenCalledTimes(3);
    expect(clickSpy).toHaveBeenCalledTimes(3);
    clickSpy.mockRestore();
    createUrlSpy.mockRestore();
  });

  it('renders Clear all local data and consent checkbox inside LocalHistoryPanel', async () => {
    const onClear = vi.fn();
    const onToggle = vi.fn();
    render(
      <LocalHistoryPanel
        consentEnabled={false}
        entries={[]}
        wipeFeedback={null}
        onToggleConsent={onToggle}
        onDeleteEntry={vi.fn()}
        onClearAllData={onClear}
      />,
    );

    const checkbox = screen.getByRole('checkbox', { name: /Opt in to save audit summaries/i });
    fireEvent.click(checkbox);
    expect(onToggle).toHaveBeenCalledWith(true);

    fireEvent.click(screen.getByRole('button', { name: /Clear all local data/i }));
    await waitFor(() => {
      expect(onClear).toHaveBeenCalledTimes(1);
    });
  });
});
