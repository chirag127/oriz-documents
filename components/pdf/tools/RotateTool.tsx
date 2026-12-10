'use client';

import { DownloadIcon, RotateCcwIcon, RotateCwIcon, Undo2Icon } from 'lucide-react';
import { useState } from 'react';
import { PageGrid } from '@/components/pdf/PageGrid';
import { PdfWorkspace } from '@/components/pdf/PdfWorkspace';
import { PrivacyLine, ToolMessages } from '@/components/pdf/shared';
import { usePdfWorkspace } from '@/components/pdf/workspace';
import { Button } from '@/components/ui/button';
import { downloadBytes } from '@/lib/pdf/browser';
import { pluralize } from '@/lib/pdf/options';
import { normalizeAngle, rotatePdfBytes } from '@/lib/pdf/page-ops';
import { baseName, describeFileError } from '@/lib/pdf/pdf-utils';

type Angles = Readonly<Record<number, number>>;

export default function RotateTool() {
  const ws = usePdfWorkspace();
  const file = ws.activeFile;
  const [angles, setAngles] = useState<Angles>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  // Reset when the active file changes (adjusting state during render, as React recommends).
  const [trackedId, setTrackedId] = useState(ws.activeFileId);
  if (trackedId !== ws.activeFileId) {
    setTrackedId(ws.activeFileId);
    setAngles({});
    setError(null);
    setStatus(null);
  }

  const pageCount = file?.pageCount ?? 0;
  const ready = file !== null && file.pageCount !== null && file.error === undefined;
  const changed = Object.entries(angles).filter(([, angle]) => angle !== 0);
  const selected = Array.from(ws.selectedPages);

  function rotatePages(pages: readonly number[], delta: number) {
    setStatus(null);
    setAngles((prev) => {
      const next: Record<number, number> = { ...prev };
      for (const page of pages) next[page] = normalizeAngle((prev[page] ?? 0) + delta);
      return next;
    });
  }

  const allPages = Array.from({ length: pageCount }, (_, index) => index + 1);

  async function build(): Promise<Uint8Array | null> {
    if (!file || !ready) return null;
    if (changed.length === 0) {
      setError('Rotate at least one page first.');
      return null;
    }
    setBusy(true);
    setError(null);
    setStatus('Rotating in your browser...');
    try {
      const rotations: Record<number, number> = {};
      for (const [page, angle] of changed) rotations[Number(page)] = angle;
      return await rotatePdfBytes(file.bytes, rotations);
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
    downloadBytes(out, `${baseName(file.name)}-rotated.pdf`, 'application/pdf');
    setStatus(`Rotated ${pluralize(changed.length, 'page')}. Your download has started.`);
  }

  async function handleApply() {
    if (!file) return;
    const out = await build();
    if (!out) return;
    await ws.replaceFile(file.id, out);
    setAngles({});
    setStatus('Applied. The workspace file now has the new rotation.');
  }

  return (
    <div className="space-y-6">
      <PdfWorkspace disabled={busy} />

      {file && ready && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={() => rotatePages(allPages, 90)}>
              <RotateCwIcon aria-hidden="true" />
              Rotate all 90° right
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => rotatePages(allPages, -90)}
            >
              <RotateCcwIcon aria-hidden="true" />
              Rotate all 90° left
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => rotatePages(allPages, 180)}
            >
              Rotate all 180°
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy || selected.length === 0}
              onClick={() => rotatePages(selected, 90)}
            >
              <RotateCwIcon aria-hidden="true" />
              Rotate selected ({selected.length})
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={busy || changed.length === 0}
              onClick={() => setAngles({})}
            >
              <Undo2Icon aria-hidden="true" />
              Reset
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            Click thumbnails to select pages. {pluralize(changed.length, 'page')} will be rotated.
          </p>

          <PageGrid
            selectable
            rotation={(page) => angles[page] ?? 0}
            actions={(page) => (
              <span className="flex gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label={`Rotate page ${page} left`}
                  title="Rotate left"
                  disabled={busy}
                  onClick={() => rotatePages([page], -90)}
                >
                  <RotateCcwIcon aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label={`Rotate page ${page} right`}
                  title="Rotate right"
                  disabled={busy}
                  onClick={() => rotatePages([page], 90)}
                >
                  <RotateCwIcon aria-hidden="true" />
                </Button>
              </span>
            )}
          />

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="lg"
              disabled={busy || changed.length === 0}
              onClick={() => void handleDownload()}
            >
              <DownloadIcon aria-hidden="true" />
              {busy ? 'Rotating...' : 'Download rotated PDF'}
            </Button>
            <Button
              type="button"
              size="lg"
              variant="outline"
              disabled={busy || changed.length === 0}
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
