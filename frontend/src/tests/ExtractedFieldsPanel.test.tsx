import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { extractStructuredDocument } from '../domain/structuredExtractor';
import { ExtractedFieldsPanel } from '../features/extraction/ExtractedFieldsPanel';
import { useExtractedDocument } from '../hooks/useExtractedDocument';
import { US_CAFE_RECEIPT_WORDS } from './fixtures/receiptFixtures';

function Harness() {
  const {
    extractedDoc,
    canUndo,
    canRedo,
    extractFromPages,
    updateTextField,
    updateMoneyField,
    updateCurrency,
    addLineItem,
    updateLineItem,
    removeLineItem,
    undo,
    redo,
  } = useExtractedDocument('doc-1');

  return (
    <div>
      <button
        type="button"
        onClick={() =>
          extractFromPages('doc-1', [
            {
              pageNumber: 1,
              mode: 'preprocessed',
              thresholdMethod: 'otsu',
              text: US_CAFE_RECEIPT_WORDS.map((w) => w.text).join(' '),
              meanConfidence: 0.94,
              words: US_CAFE_RECEIPT_WORDS,
              quality: {
                width: 800,
                height: 1000,
                meanBrightness: 200,
                contrastStdDev: 45,
                laplacianVariance: 320,
                rating: 'good',
                warnings: [],
              },
              preprocessMs: 10,
              ocrMs: 40,
            },
          ])
        }
      >
        Populate extracted
      </button>
      {extractedDoc ? (
        <ExtractedFieldsPanel
          extracted={extractedDoc}
          canUndo={canUndo}
          canRedo={canRedo}
          highlightedFieldKey={null}
          onHighlightField={vi.fn()}
          onUpdateTextField={updateTextField}
          onUpdateMoneyField={updateMoneyField}
          onUpdateCurrency={updateCurrency}
          onAddLineItem={addLineItem}
          onUpdateLineItem={updateLineItem}
          onRemoveLineItem={removeLineItem}
          onUndo={undo}
          onRedo={redo}
        />
      ) : null}
    </div>
  );
}

describe('ExtractedFieldsPanel interactive editing & Undo/Redo', () => {
  it('supports editing fields, validating bad money input, and undoing/redoing changes', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: /populate extracted/i }));

    const merchantInput = screen.getByLabelText(/Merchant \/ Vendor/i) as HTMLInputElement;
    expect(merchantInput.value).toBe('HARBOR ROASTERS CAFE');

    fireEvent.change(merchantInput, { target: { value: 'Harbor Roasters LLC' } });
    expect(merchantInput.value).toBe('Harbor Roasters LLC');

    fireEvent.click(screen.getByRole('button', { name: /undo field edit/i }));
    expect(merchantInput.value).toBe('HARBOR ROASTERS CAFE');

    fireEvent.click(screen.getByRole('button', { name: /redo field edit/i }));
    expect(merchantInput.value).toBe('Harbor Roasters LLC');

    const totalInput = screen.getByLabelText(/Total Amount/i) as HTMLInputElement;
    fireEvent.change(totalInput, { target: { value: 'invalid$$$' } });
    fireEvent.blur(totalInput);
    expect(screen.getByRole('alert')).toHaveTextContent(/Enter a valid amount/i);
  });

  it('invokes source highlight callback when a field is focused', () => {
    const onHighlight = vi.fn();
    const doc = extractStructuredDocument('doc-us', US_CAFE_RECEIPT_WORDS);
    render(
      <ExtractedFieldsPanel
        extracted={doc}
        canUndo={false}
        canRedo={false}
        highlightedFieldKey={null}
        onHighlightField={onHighlight}
        onUpdateTextField={vi.fn()}
        onUpdateMoneyField={() => true}
        onUpdateCurrency={vi.fn()}
        onAddLineItem={vi.fn()}
        onUpdateLineItem={vi.fn()}
        onRemoveLineItem={vi.fn()}
        onUndo={vi.fn()}
        onRedo={vi.fn()}
      />,
    );

    fireEvent.focus(screen.getByLabelText(/Total Amount/i));
    expect(onHighlight).toHaveBeenCalledWith('totalMinorUnits', doc.totalMinorUnits.bbox);
  });
});
