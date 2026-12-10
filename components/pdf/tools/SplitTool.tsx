'use client';

import { DownloadIcon, FileArchiveIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { PdfWorkspace } from '@/components/pdf/PdfWorkspace';
import { PrivacyLine, ToolMessages } from '@/components/pdf/shared';
import { usePdfWorkspace } from '@/components/pdf/workspace';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { downloadBytes } from '@/lib/pdf/browser';
import { buildSplitGroups, pluralize, type SplitMode } from '@/lib/pdf/options';
import { createZipBytes, splitPdfBytes } from '@/lib/pdf/pdf-ops';
import { baseName, describeFileError, formatBytes, groupFileName } from '@/lib/pdf/pdf-utils';

interface SplitPart {
  readonly name: string;
  readonly bytes: Uint8Array;
  readonly pages: number;
}

export default function SplitTool() {
  const modeId = useId();
  const rangeId = useId();
  const chunkId = useId();
  const ws = usePdfWorkspace();
  const file = ws.activeFile;
  const [mode, setMode] = useState<SplitMode>('ranges');
  const [rangeText, setRangeText] = useState('');
  const [chunk, setChunk] = useState('2');
  const [parts, setParts] = useState<SplitPart[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  // Reset results when the active file changes (adjusting state during render, as React recommends).
  const [trackedId, setTrackedId] = useState(ws.activeFileId);
  if (trackedId !== ws.activeFileId) {
    setTrackedId(ws.activeFileId);
    setParts([]);
    setError(null);
    setStatus(null);
  }

  const pageCount = file?.pageCount ?? 0;
  const ready = file !== null && file.pageCount !== null && file.error === undefined;

  async function handleSplit() {
    if (!file || !ready) return;
    const plan = buildSplitGroups(mode, pageCount, rangeText, Number(chunk));
    if (!plan.ok) {
      setError(plan.error);
      return;
    }
    setBusy(true);
    setError(null);
    setParts([]);
    setStatus('Splitting in your browser...');
    try {
      const outputs = await splitPdfBytes(file.bytes, plan.groups);
      const next = outputs.map((bytes, index) => {
        const group = plan.groups[index] ?? [];
        return { name: groupFileName(file.name, group), bytes, pages: group.length };
      });
      setParts(next);
      setStatus(`Created ${pluralize(next.length, 'file')}. Download them below.`);
    } catch (err) {
      setError(describeFileError(err, file.name));
      setStatus(null);
    } finally {
      setBusy(false);
    }
  }

  async function handleZip() {
    if (!file || parts.length === 0) return;
    try {
      const zip = await createZipBytes(parts.map((part) => ({ name: part.name, bytes: part.bytes })));
      downloadBytes(zip, `${baseName(file.name)}-split.zip`, 'application/zip');
    } catch (err) {
      setError(describeFileError(err));
    }
  }

  return (
    <div className="space-y-6">
      <PdfWorkspace disabled={busy} />

      {file && (
        <div className="grid gap-4 sm:grid-cols-2">
          <p className="text-sm text-muted-foreground sm:col-span-2">
            Splitting <span className="font-medium text-foreground">{file.name}</span>
            {file.pageCount !== null
              ? ` (${pluralize(file.pageCount, 'page')}, ${formatBytes(file.size)})`
              : ''}
            {file.pageCount === null && !file.error ? ' (counting pages...)' : ''}
          </p>
          <div className="grid gap-2">
            <Label htmlFor={modeId}>Split mode</Label>
            <NativeSelect
              id={modeId}
              className="w-full"
              value={mode}
              onChange={(event) => setMode(event.target.value as SplitMode)}
            >
              <NativeSelectOption value="ranges">Custom page ranges</NativeSelectOption>
              <NativeSelectOption value="every">Every page as its own file</NativeSelectOption>
              <NativeSelectOption value="chunks">Every N pages</NativeSelectOption>
            </NativeSelect>
          </div>
          {mode === 'ranges' && (
            <div className="grid gap-2">
              <Label htmlFor={rangeId}>Page ranges</Label>
              <Input
                id={rangeId}
                value={rangeText}
                placeholder="For example 1-3, 5, 8-"
                onChange={(event) => setRangeText(event.target.value)}
              />
              <p className="text-xs text-muted-foreground">Each comma-separated part becomes one file.</p>
            </div>
          )}
          {mode === 'chunks' && (
            <div className="grid gap-2">
              <Label htmlFor={chunkId}>Pages per file</Label>
              <Input
                id={chunkId}
                type="number"
                inputMode="numeric"
                min={1}
                max={Math.max(1, pageCount)}
                value={chunk}
                onChange={(event) => setChunk(event.target.value)}
              />
            </div>
          )}
          <div className="sm:col-span-2">
            <Button type="button" size="lg" disabled={busy || !ready} onClick={() => void handleSplit()}>
              {busy ? 'Splitting...' : 'Split PDF'}
            </Button>
          </div>
        </div>
      )}

      {parts.length > 0 && (
        <section className="space-y-3" aria-label="Split results">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Split files ({parts.length})</h2>
            {parts.length > 1 && (
              <Button type="button" onClick={() => void handleZip()}>
                <FileArchiveIcon aria-hidden="true" />
                Download all as ZIP
              </Button>
            )}
          </div>
          <ul className="divide-y rounded-lg border">
            {parts.map((part) => (
              <li key={part.name} className="flex flex-wrap items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{part.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {pluralize(part.pages, 'page')} · {formatBytes(part.bytes.byteLength)}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => downloadBytes(part.bytes, part.name, 'application/pdf')}
                >
                  <DownloadIcon aria-hidden="true" />
                  Download <span className="sr-only">{part.name}</span>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ToolMessages error={error} status={status} />
      <PrivacyLine />
    </div>
  );
}
