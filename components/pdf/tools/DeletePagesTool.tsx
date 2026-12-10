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
import { deletePagesPdfBytes } from '@/lib/pdf/page-ops';
import { baseName, describeFileError, parsePageRanges } from '@/lib/pdf/pdf-utils';

export default function DeletePagesTool() {
  const rangeId = useId();
  const ws = usePdfWorkspace();
  const file = ws.activeFile;
  const [rangeText, setRangeText] = useState('');
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const [trackedId, setTrackedId] = useState(ws.activeFileId);
  if (trackedId !== ws.activeFileId) {
    setTrackedId(ws.activeFileId);
    setRangeText('');
    setRangeError(null);
    setError(null);
    setStatus(null);
  }

  const pageCount = file?.pageCount ?? 0;
  const ready = file !== null && file.pageCount !== null && file.error === undefined;
  const toDelete = Array.from(ws.selectedPages).sort((a, b) => a - b);
  const kept = pageCount - toDelete.length;
  const deletesAll = toDelete.length > 0 && kept < 1;

  function handleRange(value: string) {
    setRangeText(value);
    setStatus(null);
    if (value.trim().length === 0) {
      setRangeError(null);
      ws.clearSelection();
      return;
    }
    const parsed = parsePageRanges(value, pageCount);
    if (parsed.ok) {
      setRangeError(null);
      ws.setSelectedPages(parsed.groups.flat());
    } else {
      setRangeError(parsed.error);
    }
  }

  async function build(): Promise<Uint8Array | null> {
    if (!file || !ready || toDelete.length === 0 || deletesAll) return null;
    setBusy(true);
    setError(null);
    setStatus('Deleting pages in your browser...');
    try {
      return await deletePagesPdfBytes(file.bytes, toDelete);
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
    downloadBytes(out, `${baseName(file.name)}-edited.pdf`, 'application/pdf');
    setStatus(`Deleted ${pluralize(toDelete.length, 'page')}. Your download has started.`);
  }

  async function handleApply() {
    if (!file) return;
    const out = await build();
    if (!out) return;
    await ws.replaceFile(file.id, out);
    setRangeText('');
    setStatus(`Deleted ${pluralize(toDelete.length, 'page')} from the workspace file.`);
  }

  return (
    <div className="space-y-6">
      <PdfWorkspace disabled={busy} />

      {file && ready && (
        <div className="space-y-4">
          <div className="grid max-w-md gap-2">
            <Label htmlFor={rangeId}>Pages to delete</Label>
            <Input
              id={rangeId}
              value={rangeText}
              placeholder="For example 2, 5-7"
              aria-invalid={rangeError !== null}
              onChange={(event) => handleRange(event.target.value)}
            />
            <p className={rangeError ? 'text-sm text-destructive' : 'text-xs text-muted-foreground'}>
              {rangeError ?? 'Type pages and ranges, or click the thumbnails below.'}
            </p>
          </div>

          <p className="text-sm" role="status" aria-live="polite">
            Keeping <span className="font-semibold">{pluralize(Math.max(0, kept), 'page')}</span>, deleting{' '}
            <span className="font-semibold">{pluralize(toDelete.length, 'page')}</span>
            {toDelete.length > 0 ? ` (${toDelete.join(', ')})` : ''}.
          </p>
          {deletesAll && (
            <p className="text-sm text-destructive">
              You cannot delete every page. Keep at least one page in the PDF.
            </p>
          )}

          <PageGrid selectable dimmed={(page) => ws.selectedPages.has(page)} />

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="lg"
              disabled={busy || toDelete.length === 0 || deletesAll}
              onClick={() => void handleDownload()}
            >
              <DownloadIcon aria-hidden="true" />
              {busy ? 'Deleting...' : 'Download PDF'}
            </Button>
            <Button
              type="button"
              size="lg"
              variant="outline"
              disabled={busy || toDelete.length === 0 || deletesAll}
              onClick={() => void handleApply()}
            >
              Apply to workspace
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={busy || toDelete.length === 0}
              onClick={() => {
                ws.clearSelection();
                setRangeText('');
                setRangeError(null);
              }}
            >
              Clear selection
            </Button>
          </div>
        </div>
      )}

      <ToolMessages error={error} status={status} />
      <PrivacyLine />
    </div>
  );
}
