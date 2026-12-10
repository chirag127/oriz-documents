'use client';

import { LoaderCircleIcon, SparklesIcon } from 'lucide-react';
import { useState } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export type DraftKind = 'terms' | 'item';

interface AiDraftProps {
  /** Short context describing what the invoice is for. */
  readonly context: string;
  /** Called with generated text and target kind when the user accepts it. */
  readonly onAccept: (text: string, kind: DraftKind) => void;
}

/**
 * Optional AI polish. Dynamically imports @/lib/ai only when triggered so no
 * AI bundle touches first paint, and degrades cleanly when AI is unavailable.
 */
export function AiDraft({ context, onAccept }: AiDraftProps) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [draft, setDraft] = useState('');
  const [activeKind, setActiveKind] = useState<DraftKind>('terms');

  async function run(kind: DraftKind) {
    setBusy(true);
    setErr('');
    setDraft('');
    setActiveKind(kind);
    try {
      const { complete } = await import('@/lib/ai');
      const desc = context.trim() || 'a general professional service';
      const prompt =
        kind === 'terms'
          ? `Write concise, professional invoice payment-terms and scope-of-work notes for: ${desc}. 2-4 short sentences. Include payment window and late-fee note. Plain text, no markdown, no preamble.`
          : `Suggest one clear, professional invoice line-item description for: ${desc}. Under 12 words. Plain text only, no quotes, no preamble.`;
      const text = await complete(prompt, {
        system:
          'You are a precise invoicing assistant. Output only the requested text. Never add commentary.',
      });
      setDraft(text.trim());
    } catch {
      setErr(
        'AI drafting is unavailable right now. Type your text manually; every invoice feature works without AI.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="no-print space-y-3 rounded-lg border bg-muted/40 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-foreground">
          <SparklesIcon className="size-3.5" aria-hidden="true" />
          AI draft
        </span>
        <Button type="button" variant="outline" size="sm" onClick={() => run('terms')} disabled={busy}>
          Draft terms / scope
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => run('item')} disabled={busy}>
          Suggest line wording
        </Button>
        {busy && (
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite">
            <LoaderCircleIcon className="size-3.5 animate-spin" aria-hidden="true" />
            Thinking...
          </span>
        )}
      </div>

      {err && (
        <Alert variant="destructive">
          <AlertDescription>{err}</AlertDescription>
        </Alert>
      )}

      {draft && (
        <div className="space-y-2">
          <Label htmlFor="ai-draft-output" className="text-xs text-muted-foreground">
            {activeKind === 'terms' ? 'Suggested payment terms' : 'Suggested line item description'}
          </Label>
          <Textarea
            id="ai-draft-output"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            className="bg-background"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => {
                onAccept(draft, activeKind);
                setDraft('');
              }}
            >
              {activeKind === 'terms' ? 'Use as payment terms' : 'Use as line item'}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setDraft('')}>
              Discard
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
