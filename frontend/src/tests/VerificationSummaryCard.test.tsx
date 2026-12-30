import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { extractStructuredDocument } from '../domain/structuredExtractor';
import { verifyExtractedDocument } from '../domain/verificationEngine';
import { VerificationSummaryCard } from '../features/verification/VerificationSummaryCard';
import { US_CAFE_RECEIPT_WORDS } from './fixtures/receiptFixtures';

describe('VerificationSummaryCard human review & tax mode controls', () => {
  it('shows original vs corrected comparison and handles confirmation note callback', () => {
    const original = extractStructuredDocument('doc-1', US_CAFE_RECEIPT_WORDS);
    const edited = {
      ...original,
      totalMinorUnits: {
        ...original.totalMinorUnits,
        value: 1658,
        editedByUser: true,
      },
    };
    const summary = verifyExtractedDocument(edited);
    const onConfirm = vi.fn();
    const onChangeTax = vi.fn();

    render(
      <VerificationSummaryCard
        summary={summary}
        originalSnapshot={original}
        currentDoc={edited}
        taxMode="auto"
        onChangeTaxMode={onChangeTax}
        onConfirmReview={onConfirm}
      />,
    );

    expect(screen.getByText(/Discrepancy found/i)).toBeInTheDocument();
    expect(screen.getByText(/Original OCR total/i)).toBeInTheDocument();
    expect(screen.getByText('$14.58')).toBeInTheDocument();
    expect(screen.getByText('$16.58')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Human review note/i), {
      target: { value: 'Cashier added tip separately' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Confirm despite warning/i }));
    expect(onConfirm).toHaveBeenCalledWith(true, 'Cashier added tip separately');

    fireEvent.change(screen.getByLabelText(/Tax calculation rule/i), {
      target: { value: 'inclusive' },
    });
    expect(onChangeTax).toHaveBeenCalledWith('inclusive');
  });
});
