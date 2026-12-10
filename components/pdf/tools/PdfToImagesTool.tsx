'use client';

import { DownloadIcon, FileArchiveIcon } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { PdfWorkspace } from '@/components/pdf/PdfWorkspace';
import { PrivacyLine, ToolMessages } from '@/components/pdf/shared';
import { usePdfWorkspace } from '@/components/pdf/workspace';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { downloadBlob, downloadBytes, type RenderedPdfPage, renderPdfPagesToImages } from '@/lib/pdf/browser';
import { pluralize } from '@/lib/pdf/options';
import { createZipBytes } from '@/lib/pdf/pdf-ops';
import { baseName, describeFileError, formatBytes } from '@/lib/pdf/pdf-utils';

type ImageFormatChoice = 'png' | 'jpeg' | 'webp';

interface PreviewPage extends RenderedPdfPage {
  readonly url: string;
}

interface RenderResult {
  readonly sourceName: string;
  readonly pages: readonly PreviewPage[];
}

export default function PdfToImagesTool() {
  const formatId = useId();
  const scaleId = useId();
  const qualityId = useId();
  const rangeId = useId();
  const ws = usePdfWorkspace();
  const file = ws.activeFile;
  const [format, setFormat] = useState<ImageFormatChoice>('png');
  const [scale, setScale] = useState('1.5');
  const [quality, setQuality] = useState('0.9');
  const [rangeText, setRangeText] = useState('');
  const [result, setResult] = useState<RenderResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  // Revoke preview object URLs when the result is replaced or the tool unmounts.
  useEffect(
    () => () => {
      for (const page of result?.pages ?? []) URL.revokeObjectURL(page.url);
    },
    [result],
  );

  // Reset results when the active file changes (adjusting state during render, as React recommends).
  const [trackedId, setTrackedId] = useState(ws.activeFileId);
  if (trackedId !== ws.activeFileId) {
    setTrackedId(ws.activeFileId);
    setResult(null);
    setError(null);
    setStatus(null);
  }

  const ready = file !== null && file.pageCount !== null && file.error === undefined;
  const pages = result?.pages ?? [];

  async function handleRender() {
    if (!file || !ready) return;
    setResult(null);
    setError(null);
    setBusy(true);
    setProgress(0);
    setStatus('Loading the PDF renderer...');
    try {
      const rendered = await renderPdfPagesToImages(file.bytes, file.name, {
        format,
        scale: Number(scale),
        quality: Number(quality),
        rangeText,
        onProgress: (current, total, pageNumber) => {
          setProgress(Math.round(((current - 1) / total) * 100));
          setStatus(`Rendering page ${pageNumber} (${current} of ${total})...`);
        },
      });
      const withUrls = rendered.map((page) => ({ ...page, url: URL.createObjectURL(page.blob) }));
      setResult({ sourceName: file.name, pages: withUrls });
      setStatus(`Rendered ${pluralize(withUrls.length, 'page')}.`);
    } catch (err) {
      setError(describeFileError(err, file.name));
      setStatus(null);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  async function handleZip() {
    if (!result || result.pages.length === 0) return;
    try {
      const zip = await createZipBytes(
        result.pages.map((page) => ({ name: page.fileName, bytes: page.bytes })),
      );
      downloadBytes(zip, `${baseName(result.sourceName)}-images.zip`, 'application/zip');
    } catch (err) {
      setError(describeFileError(err));
    }
  }

  return (
    <div className="space-y-6">
      <PdfWorkspace disabled={busy} />

      {file && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <p className="text-sm text-muted-foreground sm:col-span-2 lg:col-span-4">
            Converting <span className="font-medium text-foreground">{file.name}</span>
            {file.pageCount !== null ? ` (${pluralize(file.pageCount, 'page')})` : ''}
          </p>
          <div className="grid gap-2">
            <Label htmlFor={formatId}>Image format</Label>
            <NativeSelect
              id={formatId}
              className="w-full"
              value={format}
              onChange={(event) => setFormat(event.target.value as ImageFormatChoice)}
            >
              <NativeSelectOption value="png">PNG (sharp text and diagrams)</NativeSelectOption>
              <NativeSelectOption value="jpeg">JPEG (small, works everywhere)</NativeSelectOption>
              <NativeSelectOption value="webp">WebP (smallest)</NativeSelectOption>
            </NativeSelect>
          </div>
          <div className="grid gap-2">
            <Label htmlFor={scaleId}>Resolution</Label>
            <NativeSelect
              id={scaleId}
              className="w-full"
              value={scale}
              onChange={(event) => setScale(event.target.value)}
            >
              <NativeSelectOption value="1">1x (72 DPI, fastest)</NativeSelectOption>
              <NativeSelectOption value="1.5">1.5x (108 DPI, clear reading)</NativeSelectOption>
              <NativeSelectOption value="2">2x (144 DPI, sharp zoom)</NativeSelectOption>
            </NativeSelect>
          </div>
          <div className="grid gap-2">
            <Label htmlFor={qualityId}>Quality</Label>
            <NativeSelect
              id={qualityId}
              className="w-full"
              value={quality}
              disabled={format === 'png'}
              aria-describedby={`${qualityId}-hint`}
              onChange={(event) => setQuality(event.target.value)}
            >
              <NativeSelectOption value="0.9">High (90%)</NativeSelectOption>
              <NativeSelectOption value="0.75">Medium (75%)</NativeSelectOption>
              <NativeSelectOption value="0.6">Small file (60%)</NativeSelectOption>
            </NativeSelect>
            <p id={`${qualityId}-hint`} className="text-xs text-muted-foreground">
              {format === 'png'
                ? 'PNG is lossless, so quality does not apply.'
                : 'Lower quality gives smaller files.'}
            </p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor={rangeId}>Pages to convert (optional)</Label>
            <Input
              id={rangeId}
              value={rangeText}
              placeholder="All pages, or 1-3, 5"
              onChange={(event) => setRangeText(event.target.value)}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <Button type="button" size="lg" disabled={busy || !ready} onClick={() => void handleRender()}>
              {busy ? 'Rendering...' : 'Convert to images'}
            </Button>
          </div>
        </div>
      )}

      {pages.length > 0 && (
        <section className="space-y-3" aria-label="Rendered images">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Images ({pages.length})</h2>
            <Button type="button" onClick={() => void handleZip()}>
              <FileArchiveIcon aria-hidden="true" />
              Download all as ZIP
            </Button>
          </div>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {pages.map((page) => (
              <li key={page.pageNumber} className="space-y-2 rounded-lg border p-2">
                {/* biome-ignore lint/performance/noImgElement: local object URL preview, static export */}
                <img
                  src={page.url}
                  alt={`Page ${page.pageNumber} of ${result?.sourceName ?? 'the PDF'}`}
                  width={page.width}
                  height={page.height}
                  className="h-auto w-full rounded border bg-white"
                />
                <p className="text-sm font-medium">Page {page.pageNumber}</p>
                <p className="text-xs text-muted-foreground">
                  {page.width} x {page.height} px · {formatBytes(page.blob.size)}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="w-full"
                  onClick={() => downloadBlob(page.blob, page.fileName)}
                >
                  <DownloadIcon aria-hidden="true" />
                  Download <span className="sr-only">{page.fileName}</span>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ToolMessages error={error} status={status} progress={progress} />
      <PrivacyLine />
    </div>
  );
}
