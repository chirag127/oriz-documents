'use client';

import { ArrowLeftIcon, ArrowRightIcon, ArrowUpDownIcon, DownloadIcon, Undo2Icon } from 'lucide-react';
import { useState } from 'react';
import { PageGrid } from '@/components/pdf/PageGrid';
import { PdfWorkspace } from '@/components/pdf/PdfWorkspace';
import { PrivacyLine, ToolMessages } from '@/components/pdf/shared';
import { usePdfWorkspace } from '@/components/pdf/workspace';
import { Button } from '@/components/ui/button';
import { downloadBytes } from '@/lib/pdf/browser';
import { reorderPdfBytes } from '@/lib/pdf/page-ops';
import { baseName, describeFileError, moveItem } from '@/lib/pdf/pdf-utils';

function identity(pageCount: number): number[] {
  return Array.from({ length: pageCount }, (_, index) => index + 1);
}

export default function ReorderTool() {
  const ws = usePdfWorkspace();
  const file = ws.activeFile;
  const pageCount = file?.pageCount ?? 0;
  const [order, setOrder] = useState<number[]>(() => identity(pageCount));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  // Reset when the active file or its page count changes (adjusting state during render).
  const key = `${ws.activeFileId ?? ''}:${pageCount}`;
  const [trackedKey, setTrackedKey] = useState(key);
  if (trackedKey !== key) {
    setTrackedKey(key);
    setOrder(identity(pageCount));
    setError(null);
    setStatus(null);
  }

  const ready = file !== null && file.pageCount !== null && file.error === undefined;
  const changed = order.some((page, index) => page !== index + 1);

  function move(from: number, to: number) {
    setStatus(null);
    setOrder((prev) => moveItem(prev, from, to));
  }

  async function build(): Promise<Uint8Array | null> {
    if (!file || !ready) return null;
    setBusy(true);
    setError(null);
    setStatus('Reordering in your browser...');
    try {
      return await reorderPdfBytes(file.bytes, order);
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
    downloadBytes(out, `${baseName(file.name)}-reordered.pdf`, 'application/pdf');
    setStatus('Done. Your download has started.');
  }

  async function handleApply() {
    if (!file) return;
    const out = await build();
    if (!out) return;
    await ws.replaceFile(file.id, out);
    setStatus('Applied. The workspace file now has the new page order.');
  }

  return (
    <div className="space-y-6">
      <PdfWorkspace disabled={busy} />

      {file && ready && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setOrder((prev) => [...prev].reverse())}
            >
              <ArrowUpDownIcon aria-hidden="true" />
              Reverse order
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={busy || !changed}
              onClick={() => setOrder(identity(pageCount))}
            >
              <Undo2Icon aria-hidden="true" />
              Reset order
            </Button>
          </div>

          <PageGrid
            pages={order}
            actions={(page, index) => (
              <span className="flex gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label={`Move page ${page} left`}
                  title="Move left"
                  disabled={busy || index === 0}
                  onClick={() => move(index, index - 1)}
                >
                  <ArrowLeftIcon aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label={`Move page ${page} right`}
                  title="Move right"
                  disabled={busy || index === order.length - 1}
                  onClick={() => move(index, index + 1)}
                >
                  <ArrowRightIcon aria-hidden="true" />
                </Button>
              </span>
            )}
          />

          <div className="flex flex-wrap gap-2">
            <Button type="button" size="lg" disabled={busy || !changed} onClick={() => void handleDownload()}>
              <DownloadIcon aria-hidden="true" />
              {busy ? 'Reordering...' : 'Download reordered PDF'}
            </Button>
            <Button
              type="button"
              size="lg"
              variant="outline"
              disabled={busy || !changed}
              onClick={() => void handleApply()}
            >
              Apply to workspace
            </Button>
          </div>
          {!changed && <p className="text-sm text-muted-foreground">Move a page to enable download.</p>}
        </div>
      )}

      <ToolMessages error={error} status={status} />
      <PrivacyLine />
    </div>
  );
}
