import { Plus, Redo2, Trash2, Undo2 } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '../../components/ui/Button';
import type { ExtractedDocument, ExtractedField } from '../../domain/extractionSchema';
import {
  CURRENCY_SPECS,
  formatMinorUnits,
  parseMoneyToMinorUnits,
  type CurrencyCode,
} from '../../domain/monetary';
import type { NormalizedBbox } from '../../domain/ocrTypes';
import type {
  EditableMoneyFieldKey,
  EditableTextFieldKey,
  LineItemPatch,
} from '../../hooks/useExtractedDocument';

interface ExtractedFieldsPanelProps {
  extracted: ExtractedDocument;
  canUndo: boolean;
  canRedo: boolean;
  highlightedFieldKey: string | null;
  onHighlightField: (fieldKey: string | null, bbox: NormalizedBbox | null) => void;
  onUpdateTextField: (field: EditableTextFieldKey, value: string) => void;
  onUpdateMoneyField: (field: EditableMoneyFieldKey, rawInput: string) => boolean;
  onUpdateCurrency: (currency: CurrencyCode) => void;
  onAddLineItem: () => void;
  onUpdateLineItem: (itemId: string, patch: LineItemPatch) => void;
  onRemoveLineItem: (itemId: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  extrasAfterFields?: ReactNode;
}

function renderSourceBadge<T>(field: ExtractedField<T>) {
  if (field.editedByUser) {
    return (
      <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[11px] font-medium text-primary">
        Edited
      </span>
    );
  }
  if (field.source === 'missing' || field.value === null) {
    return (
      <span className="rounded bg-subtle px-1.5 py-0.5 text-[11px] font-medium text-text-secondary">
        Missing
      </span>
    );
  }
  const pct = Math.round(field.confidence * 100);
  const lowConf = field.confidence < 0.7;
  return (
    <span
      className={[
        'rounded px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums',
        lowConf ? 'bg-warning/15 text-warning' : 'bg-success/15 text-success',
      ].join(' ')}
    >
      OCR {pct}%
    </span>
  );
}

interface MoneyInputRowProps {
  id: string;
  fieldKey: EditableMoneyFieldKey;
  label: string;
  field: ExtractedField<number>;
  currency: CurrencyCode;
  scale: 0 | 2 | 3;
  isHighlighted: boolean;
  onFocusField: (fieldKey: string, bbox: NormalizedBbox | null) => void;
  onCommit: (fieldKey: EditableMoneyFieldKey, rawInput: string) => boolean;
}

function MoneyInputRow({
  id,
  fieldKey,
  label,
  field,
  currency,
  scale,
  isHighlighted,
  onFocusField,
  onCommit,
}: MoneyInputRowProps) {
  const formatted = field.value === null ? '' : formatMinorUnits(field.value, currency, false);
  const [draft, setDraft] = useState(formatted);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(formatted);
    setError(null);
  }, [formatted, field.value]);

  const exampleAmount = scale === 0 ? '1200' : scale === 3 ? '12.500' : '24.50';

  return (
    <div
      className={[
        'rounded-lg border p-2 transition-colors',
        isHighlighted ? 'border-warning bg-warning/5' : 'border-border bg-canvas',
      ].join(' ')}
      onClick={() => onFocusField(fieldKey, field.bbox)}
    >
      <div className="flex items-center justify-between gap-2 mb-1">
        <label htmlFor={id} className="text-xs font-medium text-text-secondary">
          {label}
        </label>
        <div className="flex items-center gap-1.5">
          {field.bbox ? (
            <span className="text-[11px] text-primary font-medium">Source linked</span>
          ) : null}
          {renderSourceBadge(field)}
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="font-mono text-xs text-text-secondary">{CURRENCY_SPECS[currency].symbol}</span>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          value={draft}
          placeholder={`e.g. ${exampleAmount}`}
          aria-invalid={error !== null}
          onFocus={() => onFocusField(fieldKey, field.bbox)}
          onChange={(e) => {
            setDraft(e.target.value);
            if (error) setError(null);
          }}
          onBlur={() => {
            if (draft === formatted) return;
            const ok = onCommit(fieldKey, draft);
            if (!ok) {
              setError(`Enter a valid amount (e.g. ${exampleAmount}) or leave blank.`);
            }
          }}
          className="w-full rounded border border-border bg-surface px-2 py-1 font-mono text-xs text-text-primary tabular-nums focus:border-primary focus:outline-none"
        />
      </div>
      {error ? (
        <p role="alert" className="m-0 mt-1 text-[11px] text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function ExtractedFieldsPanel({
  extracted,
  canUndo,
  canRedo,
  highlightedFieldKey,
  onHighlightField,
  onUpdateTextField,
  onUpdateMoneyField,
  onUpdateCurrency,
  onAddLineItem,
  onUpdateLineItem,
  onRemoveLineItem,
  onUndo,
  onRedo,
  extrasAfterFields,
}: ExtractedFieldsPanelProps) {
  const [lineDrafts, setLineDrafts] = useState<Record<string, { unit?: string; total?: string; error?: string }>>({});

  useEffect(() => {
    setLineDrafts({});
  }, [extracted.documentId, extracted.lineItems]);

  return (
    <section
      aria-label="Structured extracted fields"
      data-tour-id="tour-extracted-fields"
      className="flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="m-0 text-sm font-semibold">Extracted fields</h3>
          <p className="m-0 text-xs text-text-secondary">
            Click any field to highlight its detected region on the document.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            disabled={!canUndo}
            aria-label="Undo field edit"
            onClick={onUndo}
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Undo</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={!canRedo}
            aria-label="Redo field edit"
            onClick={onRedo}
          >
            <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Redo</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {(
          [
            ['merchant', 'Merchant / Vendor', extracted.merchant, 'Merchant name'],
            ['date', 'Document Date', extracted.date, 'YYYY-MM-DD'],
            ['invoiceNumber', 'Invoice / Receipt #', extracted.invoiceNumber, 'Optional ID'],
          ] as const
        ).map(([key, label, field, placeholder]) => (
          <div
            key={key}
            className={[
              'rounded-lg border p-2 transition-colors',
              key === 'merchant' ? 'sm:col-span-2' : '',
              highlightedFieldKey === key ? 'border-warning bg-warning/5' : 'border-border bg-canvas',
            ].join(' ')}
            onClick={() => onHighlightField(key, field.bbox)}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <label htmlFor={`field-${key}`} className="text-xs font-medium text-text-secondary">
                {label}
              </label>
              {renderSourceBadge(field)}
            </div>
            <input
              id={`field-${key}`}
              type="text"
              value={field.value ?? ''}
              placeholder={placeholder}
              onFocus={() => onHighlightField(key, field.bbox)}
              onChange={(e) => onUpdateTextField(key, e.target.value)}
              className="w-full rounded border border-border bg-surface px-2 py-1 text-xs text-text-primary focus:border-primary focus:outline-none"
            />
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-border bg-canvas p-2">
        <label htmlFor="currency-select" className="block text-xs font-medium text-text-secondary mb-1">
          Currency
        </label>
        <select
          id="currency-select"
          value={extracted.currency}
          onChange={(e) => onUpdateCurrency(e.target.value as CurrencyCode)}
          className="w-full rounded border border-border bg-surface px-2 py-1 text-xs text-text-primary focus:border-primary focus:outline-none"
        >
          {(Object.keys(CURRENCY_SPECS) as CurrencyCode[]).map((code) => (
            <option key={code} value={code}>
              {code} ({CURRENCY_SPECS[code].symbol}) - {CURRENCY_SPECS[code].scale} decimal digits
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <MoneyInputRow
          id="field-subtotal"
          fieldKey="subtotalMinorUnits"
          label="Subtotal"
          field={extracted.subtotalMinorUnits}
          currency={extracted.currency}
          scale={extracted.currencyScale}
          isHighlighted={highlightedFieldKey === 'subtotalMinorUnits'}
          onFocusField={(k, bbox) => onHighlightField(k, bbox)}
          onCommit={onUpdateMoneyField}
        />
        <MoneyInputRow
          id="field-discount"
          fieldKey="discountMinorUnits"
          label="Discount / Coupon"
          field={extracted.discountMinorUnits}
          currency={extracted.currency}
          scale={extracted.currencyScale}
          isHighlighted={highlightedFieldKey === 'discountMinorUnits'}
          onFocusField={(k, bbox) => onHighlightField(k, bbox)}
          onCommit={onUpdateMoneyField}
        />
        <MoneyInputRow
          id="field-tax"
          fieldKey="taxMinorUnits"
          label="Tax"
          field={extracted.taxMinorUnits}
          currency={extracted.currency}
          scale={extracted.currencyScale}
          isHighlighted={highlightedFieldKey === 'taxMinorUnits'}
          onFocusField={(k, bbox) => onHighlightField(k, bbox)}
          onCommit={onUpdateMoneyField}
        />
        <MoneyInputRow
          id="field-charges"
          fieldKey="additionalChargesMinorUnits"
          label="Service / Tip / Delivery"
          field={extracted.additionalChargesMinorUnits}
          currency={extracted.currency}
          scale={extracted.currencyScale}
          isHighlighted={highlightedFieldKey === 'additionalChargesMinorUnits'}
          onFocusField={(k, bbox) => onHighlightField(k, bbox)}
          onCommit={onUpdateMoneyField}
        />
        <div className="sm:col-span-2">
          <MoneyInputRow
            id="field-total"
            fieldKey="totalMinorUnits"
            label="Total Amount"
            field={extracted.totalMinorUnits}
            currency={extracted.currency}
            scale={extracted.currencyScale}
            isHighlighted={highlightedFieldKey === 'totalMinorUnits'}
            onFocusField={(k, bbox) => onHighlightField(k, bbox)}
            onCommit={onUpdateMoneyField}
          />
        </div>
      </div>

      {extracted.taxComponents.length > 0 ? (
        <div className="rounded-lg border border-border bg-canvas p-2 text-xs">
          <div className="font-medium text-text-secondary mb-1">Detected tax components</div>
          <div className="flex flex-wrap gap-1.5">
            {extracted.taxComponents.map((comp, idx) => (
              <button
                key={`${comp.label}_${idx}`}
                type="button"
                onClick={() => onHighlightField(`tax_${idx}`, comp.bbox)}
                className="rounded border border-border bg-surface px-2 py-0.5 font-mono text-[11px] tabular-nums hover:border-primary"
              >
                {comp.label}: {formatMinorUnits(comp.amountMinorUnits, extracted.currency)}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="rounded-lg border border-border bg-canvas p-2.5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-semibold">Line items ({extracted.lineItems.length})</span>
          <Button variant="secondary" size="sm" onClick={onAddLineItem}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add item</span>
          </Button>
        </div>

        {extracted.lineItems.length === 0 ? (
          <p className="m-0 text-xs text-text-secondary">
            No tabular line items detected. Add items manually if you want item sum auditing.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {extracted.lineItems.map((item, idx) => {
              const draft = lineDrafts[item.id];
              const totalDisplay =
                draft?.total ??
                (item.totalMinorUnits === null
                  ? ''
                  : formatMinorUnits(item.totalMinorUnits, extracted.currency, false));

              return (
                <div
                  key={item.id}
                  onClick={() => onHighlightField(`line_${item.id}`, item.bbox)}
                  className={[
                    'rounded border p-2 text-xs',
                    highlightedFieldKey === `line_${item.id}`
                      ? 'border-warning bg-warning/5'
                      : 'border-border bg-surface',
                  ].join(' ')}
                >
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <input
                      aria-label={`Line item ${idx + 1} description`}
                      type="text"
                      value={item.description}
                      onFocus={() => onHighlightField(`line_${item.id}`, item.bbox)}
                      onChange={(e) => onUpdateLineItem(item.id, { description: e.target.value })}
                      className="flex-1 rounded border border-border bg-canvas px-2 py-1 text-xs text-text-primary focus:border-primary focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label={`Remove line item ${item.description}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveLineItem(item.id);
                      }}
                      className="rounded p-1 text-text-secondary hover:bg-subtle hover:text-error"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="flex items-center gap-1 text-[11px] text-text-secondary">
                      <span>Qty</span>
                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={item.quantity}
                        onChange={(e) => {
                          const qty = Number(e.target.value);
                          if (Number.isFinite(qty) && qty > 0) {
                            onUpdateLineItem(item.id, { quantity: qty });
                          }
                        }}
                        className="w-full rounded border border-border bg-canvas px-1.5 py-0.5 font-mono text-xs text-text-primary tabular-nums"
                      />
                    </label>
                    <label className="flex items-center gap-1 text-[11px] text-text-secondary">
                      <span>Total</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={totalDisplay}
                        onChange={(e) => {
                          setLineDrafts((prev) => ({
                            ...prev,
                            [item.id]: { ...prev[item.id], total: e.target.value, error: undefined },
                          }));
                        }}
                        onBlur={() => {
                          const raw = lineDrafts[item.id]?.total;
                          if (raw === undefined) return;
                          if (raw.trim().length === 0) {
                            onUpdateLineItem(item.id, { totalMinorUnits: null });
                            return;
                          }
                          const parsed = parseMoneyToMinorUnits(raw, extracted.currencyScale);
                          if (parsed === null) {
                            setLineDrafts((prev) => ({
                              ...prev,
                              [item.id]: { ...prev[item.id], total: raw, error: 'Invalid amount' },
                            }));
                            return;
                          }
                          onUpdateLineItem(item.id, { totalMinorUnits: parsed });
                        }}
                        className="w-full rounded border border-border bg-canvas px-1.5 py-0.5 font-mono text-xs text-text-primary tabular-nums"
                      />
                    </label>
                  </div>
                  {draft?.error ? (
                    <p className="m-0 mt-1 text-[11px] text-error">{draft.error}</p>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {extrasAfterFields}
    </section>
  );
}
