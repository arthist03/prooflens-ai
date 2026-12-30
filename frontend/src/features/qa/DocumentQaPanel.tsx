import { Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { answerAuditQuestion, type QaAnswer } from '../../domain/documentQa';
import type { AuditExportRecord } from '../../domain/exportFormatter';

interface DocumentQaPanelProps {
  records: AuditExportRecord[];
}

const SUGGESTED_QUESTIONS = [
  'Which receipts have discrepancies?',
  'What is the total amount?',
  'Which receipt has the highest tax?',
];

export function DocumentQaPanel({ records }: DocumentQaPanelProps) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<QaAnswer | null>(null);

  const ask = (q: string) => {
    setQuestion(q);
    setAnswer(answerAuditQuestion(q, records));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    ask(question);
  };

  return (
    <Card className="p-4 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Search className="h-4 w-4 text-primary" aria-hidden="true" />
        <h3 className="m-0 text-sm font-semibold">Evidence-Grounded Document Q&amp;A</h3>
      </div>

      <p className="m-0 text-xs text-text-secondary">
        Ask questions across audited receipts in this session. Numerical answers route to deterministic integer calculations with source citations.
      </p>

      <div className="flex flex-wrap gap-1.5">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={records.length === 0}
            onClick={() => ask(q)}
            className="rounded-lg border border-border bg-canvas px-2.5 py-1 text-[11px] text-text-secondary hover:border-primary hover:text-text-primary disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          aria-label="Ask a question about extracted documents"
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about totals, tax, discrepancies, or items..."
          className="flex-1 rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs text-text-primary"
        />
        <Button variant="secondary" size="sm" type="submit" disabled={records.length === 0}>
          <span>Ask</span>
        </Button>
      </form>

      {answer ? (
        <div className="rounded-lg border border-border bg-canvas p-3 text-xs flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-text-primary">Answer</span>
            <span className="rounded bg-subtle px-1.5 py-0.5 font-mono text-[10px] uppercase text-text-secondary">
              {answer.mode.replace('_', ' ')}
            </span>
          </div>
          <p className="m-0 text-text-primary">{answer.answer}</p>
          {answer.citations.length > 0 ? (
            <ul className="m-0 pl-4 text-[11px] text-text-secondary">
              {answer.citations.map((c, idx) => (
                <li key={idx}>
                  <strong>{c.documentName}</strong> ({c.field}): {c.excerpt}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="m-0 text-[11px] text-text-secondary">{answer.disclaimer}</p>
        </div>
      ) : null}
    </Card>
  );
}
