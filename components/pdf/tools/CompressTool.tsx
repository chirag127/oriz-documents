'use client';

import { DownloadIcon, ReplaceIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { PdfWorkspace } from '@/components/pdf/PdfWorkspace';
import { PrivacyLine, ToolMessages } from '@/components/pdf/shared';
import { usePdfWorkspace } from '@/components/pdf/workspace';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { compressPdfRasterBytes, downloadBytes } from '@/lib/pdf/browser';
import { COMPRESS_PRESETS, type CompressPresetKey, pluralize } from '@/lib/pdf/options';
import { compressPdfLosslessBytes } from '@/lib/pdf/pdf-ops';
import { baseName, describeFileError, formatBytes, sizeChange } from '@/lib/pdf/pdf-utils';

type CompressMode = 'lossless' | 'strong';

interface CompressResult {
  readonly name: string;
  readonly bytes: Uint8Array;
  readonly before: number;
}

export default function CompressTool() {
  const modeId = useId();
  const presetId = useId();
  const stripId = useId();
  const ws = usePdfWorkspace();
  const file = ws.activeFile;
  const [mode, setMode] = useState<CompressMode>('lossless');
  const [preset, setPreset] = useState<CompressPresetKey>('balanced');
  const [stripMetadata, setStripMetadata] = useState(true);
  const [result, setResult] = useState<CompressResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  // Reset results when the active file changes (adjusting state during render, as React recommends).
  const [trackedId, setTrackedId] = useState(ws.activeFileId);
  if (trackedId !== ws.activeFileId) {
    setTrackedId(ws.activeFileId);
    setResult(null);
    setError(null);
    setStatus(null);
  }

  const ready = file !== null && file.pageCount !== null && file.error === undefined;

  async function handleCompress() {
    if (!file || !ready) return;
    setBusy(true);
    setError(null);
    setResult(null);
    setStatus('Compressing in your browser...');
    try {
      const before = file.size;
      let output: Uint8Array;
      if (mode === 'lossless') {
        output = await compressPdfLosslessBytes(file.bytes, { stripMetadata });
      } else {
        const chosen = COMPRESS_PRESETS[preset];
        setProgress(0);
        output = await compressPdfRasterBytes(file.bytes, {
          scale: chosen.scale,
          quality: chosen.quality,
          stripMetadata,
          onProgress: (current, total) => {
            setProgress(Math.round((current / total) * 100));
            setStatus(`Re-encoding page ${current} of ${total}...`);
          },
        });
      }
      setResult({ name: `${baseName(file.name)}-compressed.pdf`, bytes: output, before });
      setStatus('Compression finished. Check the result below.');
    } catch (err) {
      setError(describeFileError(err, file.name));
      setStatus(null);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  async function handleReplace() {
    if (!file || !result) return;
    const fileName = file.name;
    setBusy(true);
    setError(null);
    try {
      await ws.replaceFile(file.id, result.bytes);
      setResult(null);
      setStatus(
        `Replaced ${fileName} in your files with the compressed version (${formatBytes(result.bytes.byteLength)}).`,
      );
    } catch (err) {
      setError(describeFileError(err, fileName));
    } finally {
      setBusy(false);
    }
  }

  const diff = result ? sizeChange(result.before, result.bytes.byteLength) : null;

  return (
    <div className="space-y-6">
      <PdfWorkspace disabled={busy} />

      {file && (
        <div className="grid gap-4 sm:grid-cols-2">
          <p className="text-sm text-muted-foreground sm:col-span-2">
            Compressing <span className="font-medium text-foreground">{file.name}</span> (
            {file.pageCount !== null ? `${pluralize(file.pageCount, 'page')}, ` : ''}
            {formatBytes(file.size)})
          </p>
          <div className="grid gap-2">
            <Label htmlFor={modeId}>Compression mode</Label>
            <NativeSelect
              id={modeId}
              className="w-full"
              value={mode}
              onChange={(event) => setMode(event.target.value as CompressMode)}
            >
              <NativeSelectOption value="lossless">Lossless optimize (keeps text sharp)</NativeSelectOption>
              <NativeSelectOption value="strong">Strong (scanned or photo PDFs)</NativeSelectOption>
            </NativeSelect>
          </div>
          {mode === 'strong' && (
            <div className="grid gap-2">
              <Label htmlFor={presetId}>Quality</Label>
              <NativeSelect
                id={presetId}
                className="w-full"
                value={preset}
                onChange={(event) => setPreset(event.target.value as CompressPresetKey)}
              >
                {(Object.keys(COMPRESS_PRESETS) as CompressPresetKey[]).map((key) => (
                  <NativeSelectOption key={key} value={key}>
                    {COMPRESS_PRESETS[key].label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <p className="text-xs text-muted-foreground">
                Strong mode turns each page into an image, so text is no longer selectable.
              </p>
            </div>
          )}
          <div className="flex items-center gap-2 sm:col-span-2">
            <input
              id={stripId}
              type="checkbox"
              className="size-4 accent-primary"
              checked={stripMetadata}
              onChange={(event) => setStripMetadata(event.target.checked)}
            />
            <Label htmlFor={stripId}>Remove document info (title, author, subject, keywords, creator)</Label>
          </div>
          <div className="sm:col-span-2">
            <Button type="button" size="lg" disabled={busy || !ready} onClick={() => void handleCompress()}>
              {busy ? 'Compressing...' : 'Compress PDF'}
            </Button>
          </div>
        </div>
      )}

      {result && diff && (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Result</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="grid grid-cols-3 gap-4 text-center">
              <div>
                <dt className="text-sm text-muted-foreground">Original</dt>
                <dd className="text-lg font-semibold">{formatBytes(result.before)}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Compressed</dt>
                <dd className="text-lg font-semibold">{formatBytes(result.bytes.byteLength)}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Saved</dt>
                <dd className="text-lg font-semibold">
                  {diff.percent === null ? 'n/a' : `${diff.percent}%`}
                </dd>
              </div>
            </dl>
            {diff.savedBytes <= 0 && (
              <p className="text-sm text-muted-foreground">
                This PDF is already compact, so the new file is not smaller. Keep your original, or try Strong
                mode.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={busy}
                onClick={() => downloadBytes(result.bytes, result.name, 'application/pdf')}
              >
                <DownloadIcon aria-hidden="true" />
                Download {result.name}
              </Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => void handleReplace()}>
                <ReplaceIcon aria-hidden="true" />
                Replace in workspace
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Replace in workspace swaps the loaded file for the compressed one, so other PDF tools use it.
            </p>
          </CardContent>
        </Card>
      )}

      <ToolMessages error={error} status={status} progress={progress} />
      <PrivacyLine />
    </div>
  );
}
