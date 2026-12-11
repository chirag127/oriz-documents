'use client';

import { ListPlusIcon, SparklesIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { LazyAiAssist } from '@/components/ai/LazyAiAssist';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { type DraftLine, parseDraftLines } from '@/lib/invoice/draft';

interface AiDraftProps {
  /** Adds the AI-suggested line items to the invoice. Totals are always computed in code. */
  readonly onAddLines: (lines: readonly DraftLine[]) => void;
  /** Fills the payment terms field. */
  readonly onTerms: (text: string) => void;
  /** Short context for the terms draft. */
  readonly context: string;
}

const LINES_INSTRUCTION =
  'You turn a plain description of work or goods into invoice line items. ' +
  'Return only a JSON array like [{"description":"Logo design","qty":1,"rate":15000,"hsn":"998391"}]. ' +
  'Use Indian SAC codes for services and HSN codes for goods when you know them, otherwise "". ' +
  'Use numbers for qty and rate. No markdown, no comments.';

const TERMS_INSTRUCTION =
  'Write concise, professional invoice payment terms for the described work: 2 to 3 short sentences ' +
  'with a payment window and a late-fee note. Plain text only.';

/** Optional AI: line items from a description, and payment terms. Uses the oz-ai client-side chain. */
export function AiDraft({ onAddLines, onTerms, context }: AiDraftProps) {
  const descId = useId();
  const [description, setDescription] = useState('');
  const [raw, setRaw] = useState('');
  const [error, setError] = useState('');
  const parsed = raw ? parseDraftLines(raw) : [];

  return (
    <div className="no-print space-y-3 rounded-lg border bg-muted/40 p-3">
      <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-foreground">
        <SparklesIcon className="size-3.5" aria-hidden="true" />
        Invoice from a description (AI)
      </p>
      <div className="grid gap-1.5">
        <Label htmlFor={descId}>Describe what you are billing for</Label>
        <Textarea
          id={descId}
          rows={2}
          value={description}
          placeholder="For example: 3 days of React development at 12000 per day and one logo design for 15000"
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <LazyAiAssist
          feature="invoice-lines"
          label="Draft line items"
          instruction={LINES_INSTRUCTION}
          value={description}
          onFill={(text) => {
            setRaw(text);
            setError('');
          }}
        />
        <LazyAiAssist
          feature="invoice-terms"
          label="Draft payment terms"
          instruction={TERMS_INSTRUCTION}
          value={description.trim() || context}
          onFill={onTerms}
        />
      </div>
      {raw && (
        <div className="space-y-2">
          {parsed.length > 0 ? (
            <ul className="space-y-1 text-sm">
              {parsed.map((line, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: draft lines are transient and unkeyed
                <li key={index} className="flex justify-between gap-3 rounded bg-background px-2 py-1">
                  <span>
                    {line.description}
                    {line.hsn && (
                      <span className="ml-1 font-mono text-xs text-muted-foreground">{line.hsn}</span>
                    )}
                  </span>
                  <span className="font-mono tabular-nums">
                    {line.qty} x {line.rate}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Waiting for line items...</p>
          )}
          <Button
            type="button"
            size="sm"
            disabled={parsed.length === 0}
            onClick={() => {
              if (parsed.length === 0) {
                setError('The AI answer had no usable line items. Edit the description and try again.');
                return;
              }
              onAddLines(parsed);
              setRaw('');
            }}
          >
            <ListPlusIcon aria-hidden="true" />
            Add {parsed.length} line{parsed.length === 1 ? '' : 's'}
          </Button>
        </div>
      )}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <p className="text-xs text-muted-foreground">
        Check every line before you send the invoice. Totals and tax are calculated by the app, not the AI.
      </p>
    </div>
  );
}
