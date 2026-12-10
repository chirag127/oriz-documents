'use client';

import { DownloadIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { PageGrid } from '@/components/pdf/PageGrid';
import { PdfWorkspace } from '@/components/pdf/PdfWorkspace';
import { PrivacyLine, ToolMessages } from '@/components/pdf/shared';
import { usePdfWorkspace } from '@/components/pdf/workspace';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { downloadBytes } from '@/lib/pdf/browser';
import { pluralize } from '@/lib/pdf/options';
import { extractPagesPdfBytes } from '@/lib/pdf/page-ops';
import { baseName, describeFileError, parsePageRanges } from '@/lib/pdf/pdf-utils';

export default function ExtractPagesTool() {
  const rangeId = useId();
  const ws = usePdfWorkspace();
  const file = ws.activeFile;
  const [rangeText, setRangeText] = useState('');
  const [rangeOrder, setRangeOrder] = useState<number[]>([]);
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const [trackedId, setTrackedId] = useState(ws.activeFileId);
  if (trackedId !== ws.activeFileId) {
    setTrackedId(ws.activeFileId);
    setRangeText('');
    setRangeOrder([]);
    setRangeError(null);
    setError(null);
    setStatus(null);
  }

  const pageCount = file?.pageCount ?? 0;
  const ready = file !== null && file.pageCount !== null && file.error === undefined;
  const selectedSorted = Array.from(ws.selectedPages).sort((a, b) => a - b);
  // Typed ranges keep the typed order, as long as the thumbnail selection still matches them.
  const rangeMatches =
    rangeOrder.length > 0 &&
    rangeOrder.length === ws.selectedPages.size &&
    rangeOrder.every((page) => ws.selectedPages.has(page));
  const pages = rangeMatches ? rangeOrder : selectedSorted;

  function handleRange(value: string) {
    setRangeText(value);
    setStatus(null);
    if (value.trim().length === 0) {
      setRangeError(null);
      setRangeOrder([]);
      ws.clearSelection();
      return;
    }
    const parsed = parsePageRanges(value, pageCount);
    if (parsed.ok) {
      const order = Array.from(new Set(parsed.groups.flat()));
      setRangeError(null);
      setRangeOrder(order);
      ws.setSelectedPages(order);
    } else {
      setRangeError(parsed.error);
    }
  }

  function resetRange() {
    setRangeText('');
    setRangeOrder([]);
    setRangeError(null);
  }

  async function build(): Promise<Uint8Array | null> {
    if (!file || !ready || pages.length === 0) return null;
    setBusy(true);
    setError(null);
    setStatus('Extracting pages in your browser...');
    try {
      return await extractPagesPdfBytes(file.bytes, pages);
    } catch (err) {
      setError(describeFileError(err, file.name));
      setStatus(null);
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function handleDownload() {
    if (!file) return;
    const out = await build();
    if (!out) return;
    downloadBytes(out, `${baseName(file.name)}-extract.pdf`, 'application/pdf');
    setStatus(`Extracted ${pluralize(pages.length, 'page')}. Your download has started.`);
  }

  async function handleApply() {
    if (!file) return;
    const out = await build();
    if (!out) return;
    const count = pages.length;
    await ws.replaceFile(file.id, out);
    resetRange();
    setStatus(`The workspace file now has only the ${pluralize(count, 'chosen page')}.`);
  }

  return (
    <div className="space-y-6">
      <PdfWorkspace disabled={busy} />

      {file && ready && (
        <div className="space-y-4">
          <div className="grid max-w-md gap-2">
            <Label htmlFor={rangeId}>Pages to extract</Label>
            <Input
              id={rangeId}
              value={rangeText}
              placeholder="For example 1-3, 8"
              aria-invalid={rangeError !== null}
              onChange={(event) => handleRange(event.target.value)}
            />
            <p className={rangeError ? 'text-sm text-destructive' : 'text-xs text-muted-foreground'}>
              {rangeError ?? 'Type pages and ranges, or click the thumbnails below.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => {
                resetRange();
                ws.setSelectedPages(Array.from({ length: pageCount }, (_, index) => index + 1));
              }}
            >
              Select all
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={busy || ws.selectedPages.size === 0}
              onClick={() => {
                resetRange();
                ws.clearSelection();
              }}
            >
              Clear
            </Button>
            <p className="text-sm" role="status" aria-live="polite">
              {pages.length === 0
                ? 'No pages chosen yet.'
                : `New PDF: ${pluralize(pages.length, 'page')} (${pages.join(', ')}).`}
            </p>
          </div>

          <PageGrid selectable />

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="lg"
              disabled={busy || pages.length === 0}
              onClick={() => void handleDownload()}
            >
              <DownloadIcon aria-hidden="true" />
              {busy ? 'Extracting...' : 'Download PDF'}
            </Button>
            <Button
              type="button"
              size="lg"
              variant="outline"
              disabled={busy || pages.length === 0}
              onClick={() => void handleApply()}
            >
              Apply to workspace
            </Button>
          </div>
        </div>
      )}

      <ToolMessages error={error} status={status} />
      <PrivacyLine />
    </div>
  );
}
