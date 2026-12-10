'use client';

import { CopyIcon, DownloadIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { PdfWorkspace } from '@/components/pdf/PdfWorkspace';
import { PrivacyLine, ToolMessages } from '@/components/pdf/shared';
import { usePdfWorkspace } from '@/components/pdf/workspace';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { downloadText } from '@/lib/pdf/browser';
import { type ExtractedPageText, extractPdfText } from '@/lib/pdf/extract';
import { pluralize } from '@/lib/pdf/options';
import { baseName, describeFileError } from '@/lib/pdf/pdf-utils';

function compose(pages: readonly ExtractedPageText[], separators: boolean): string {
  if (!separators) {
    return pages
      .map((page) => page.text)
      .filter((text) => text.length > 0)
      .join('\n\n');
  }
  return pages.map((page) => `--- Page ${page.pageNumber} ---\n${page.text}`).join('\n\n');
}

export default function ExtractTextTool() {
  const rangeId = useId();
  const outputId = useId();
  const separatorId = useId();
  const ws = usePdfWorkspace();
  const file = ws.activeFile;
  const [rangeText, setRangeText] = useState('');
  const [separators, setSeparators] = useState(true);
  const [pages, setPages] = useState<ExtractedPageText[] | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const [trackedId, setTrackedId] = useState(ws.activeFileId);
  if (trackedId !== ws.activeFileId) {
    setTrackedId(ws.activeFileId);
    setPages(null);
    setText('');
    setError(null);
    setStatus(null);
  }

  const ready = file !== null && file.pageCount !== null && file.error === undefined;

  async function handleExtract() {
    if (!file || !ready) return;
    setBusy(true);
    setError(null);
    setPages(null);
    setText('');
    setProgress(0);
    setStatus('Reading text in your browser...');
    try {
      const result = await extractPdfText(file.bytes, {
        rangeText,
        onProgress: (current, total) => setProgress(Math.round((current / total) * 100)),
      });
      setPages(result.pages);
      setText(compose(result.pages, separators));
      const empty = result.pages.filter((page) => page.text.length === 0).length;
      setStatus(
        result.fullText.length === 0
          ? 'No text found. The pages may be scanned images without a text layer.'
          : `Read ${pluralize(result.pages.length, 'page')}.${empty > 0 ? ` ${pluralize(empty, 'page')} had no text.` : ''}`,
      );
    } catch (err) {
      setError(describeFileError(err, file.name));
      setStatus(null);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  function handleSeparators(next: boolean) {
    setSeparators(next);
    if (pages) setText(compose(pages, next));
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus('Copied to the clipboard.');
    } catch {
      setError('Your browser blocked the clipboard. Select the text and copy it by hand.');
    }
  }

  return (
    <div className="space-y-6">
      <PdfWorkspace disabled={busy} />

      {file && ready && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor={rangeId}>Pages (optional)</Label>
            <Input
              id={rangeId}
              value={rangeText}
              placeholder="All pages, or for example 1-3, 5"
              onChange={(event) => setRangeText(event.target.value)}
            />
          </div>
          <div className="flex items-center gap-2 sm:self-end sm:pb-2">
            <input
              id={separatorId}
              type="checkbox"
              className="size-4 accent-primary"
              checked={separators}
              onChange={(event) => handleSeparators(event.target.checked)}
            />
            <Label htmlFor={separatorId}>Add a separator line before each page</Label>
          </div>
          <div className="sm:col-span-2">
            <Button type="button" size="lg" disabled={busy} onClick={() => void handleExtract()}>
              {busy ? 'Extracting...' : 'Extract text'}
            </Button>
          </div>
        </div>
      )}

      {pages && (
        <section className="space-y-3" aria-label="Extracted text">
          <Label htmlFor={outputId}>Extracted text (you can edit it)</Label>
          <Textarea
            id={outputId}
            value={text}
            rows={16}
            className="max-h-[32rem] min-h-64 font-mono"
            onChange={(event) => setText(event.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={text.length === 0}
              onClick={() => void handleCopy()}
            >
              <CopyIcon aria-hidden="true" />
              Copy to clipboard
            </Button>
            <Button
              type="button"
              disabled={text.length === 0 || !file}
              onClick={() => file && downloadText(text, `${baseName(file.name)}.txt`)}
            >
              <DownloadIcon aria-hidden="true" />
              Download .txt
            </Button>
          </div>
        </section>
      )}

      <ToolMessages error={error} status={status} progress={progress} />
      <PrivacyLine />
    </div>
  );
}
