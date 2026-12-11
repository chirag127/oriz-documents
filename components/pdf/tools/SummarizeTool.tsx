'use client';

import { BookOpenTextIcon, SearchIcon } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { LazyAiAssist } from '@/components/ai/LazyAiAssist';
import { PdfWorkspace } from '@/components/pdf/PdfWorkspace';
import { PrivacyLine, ToolMessages } from '@/components/pdf/shared';
import { usePdfWorkspace } from '@/components/pdf/workspace';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { ExtractedPageText } from '@/lib/pdf/extract';
import { describeFileError } from '@/lib/pdf/pdf-utils';
import {
  buildQaPrompt,
  buildSummaryPrompt,
  extractiveSummary,
  findRelevantPassages,
} from '@/lib/pdf/summarize';

export default function SummarizeTool() {
  const questionId = useId();
  const ws = usePdfWorkspace();
  const file = ws.activeFile;
  const ready = file !== null && file.pageCount !== null && file.error === undefined;
  const [pages, setPages] = useState<ExtractedPageText[] | null>(null);
  const [question, setQuestion] = useState('');
  const [asked, setAsked] = useState('');
  const [aiSummary, setAiSummary] = useState('');
  const [aiAnswer, setAiAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [trackedId, setTrackedId] = useState(ws.activeFileId);
  if (trackedId !== ws.activeFileId) {
    setTrackedId(ws.activeFileId);
    setPages(null);
    setAiSummary('');
    setAiAnswer('');
    setAsked('');
  }

  const fullText = useMemo(() => (pages ?? []).map((p) => p.text).join('\n\n'), [pages]);
  const summary = useMemo(() => (fullText ? extractiveSummary(fullText, 5) : null), [fullText]);
  const passages = useMemo(
    () =>
      pages && asked
        ? findRelevantPassages(pages, asked, 3000)
            .filter((p) => p.score > 0)
            .slice(0, 4)
        : [],
    [pages, asked],
  );

  async function read() {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const { extractPdfText } = await import('@/lib/pdf/extract');
      const result = await extractPdfText(file.bytes);
      if (!result.fullText.trim()) {
        setError('This PDF has no text layer. Run Scanned PDF to fields (OCR) first.');
      }
      setPages(result.pages);
    } catch (err) {
      setError(describeFileError(err, file.name));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PdfWorkspace disabled={busy} />

      {file && ready && !pages && (
        <Button type="button" size="lg" disabled={busy} onClick={() => void read()}>
          <BookOpenTextIcon aria-hidden="true" />
          {busy ? 'Reading...' : 'Summarize this PDF'}
        </Button>
      )}

      {summary && summary.sentences.length > 0 && (
        <section aria-labelledby="sum-h" className="space-y-3 rounded-lg border p-4">
          <h2 id="sum-h" className="text-lg font-semibold">
            Quick summary (offline)
          </h2>
          <ul className="list-disc space-y-2 pl-5 text-sm">
            {summary.sentences.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          <ul className="flex flex-wrap gap-1.5" aria-label="Keywords">
            {summary.keywords.map((k) => (
              <li key={k}>
                <Badge variant="secondary">{k}</Badge>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            {summary.wordCount.toLocaleString()} words in the document.
          </p>
          <div className="space-y-2 border-t pt-3">
            <LazyAiAssist
              feature="pdf-summary"
              label="AI summary"
              instruction="You summarize documents accurately and concisely."
              value={buildSummaryPrompt(fullText)}
              onFill={setAiSummary}
              showNotice
            />
            {aiSummary && (
              <div className="whitespace-pre-line rounded-md bg-muted/50 p-3 text-sm" aria-live="polite">
                {aiSummary}
              </div>
            )}
          </div>
        </section>
      )}

      {pages && fullText.trim() && (
        <section aria-labelledby="qa-h" className="space-y-3 rounded-lg border p-4">
          <h2 id="qa-h" className="text-lg font-semibold">
            Ask about this PDF
          </h2>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setAsked(question.trim());
              setAiAnswer('');
            }}
          >
            <div className="grid min-w-60 flex-1 gap-2">
              <Label htmlFor={questionId}>Your question</Label>
              <Input id={questionId} value={question} onChange={(e) => setQuestion(e.target.value)} />
            </div>
            <Button type="submit" variant="outline" disabled={!question.trim()}>
              <SearchIcon aria-hidden="true" />
              Find passages
            </Button>
          </form>
          {asked && passages.length === 0 && (
            <p className="text-sm text-muted-foreground">No passage matches those words. Try other words.</p>
          )}
          {passages.length > 0 && (
            <ol className="space-y-2 text-sm">
              {passages.map((p) => (
                <li key={`${p.pageNumber}:${p.text.slice(0, 40)}`} className="rounded-md bg-muted/40 p-3">
                  <span className="font-medium">Page {p.pageNumber}: </span>
                  {p.text.length > 400 ? `${p.text.slice(0, 400)}...` : p.text}
                </li>
              ))}
            </ol>
          )}
          {asked && (
            <div className="space-y-2">
              <LazyAiAssist
                feature="pdf-qa"
                label="Answer with AI"
                instruction="Answer only from the given PDF excerpts and cite page numbers."
                value={buildQaPrompt(pages, asked)}
                onFill={setAiAnswer}
              />
              {aiAnswer && (
                <div className="whitespace-pre-line rounded-md bg-muted/50 p-3 text-sm" aria-live="polite">
                  {aiAnswer}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      <ToolMessages error={error} status={null} />
      <PrivacyLine />
    </div>
  );
}
