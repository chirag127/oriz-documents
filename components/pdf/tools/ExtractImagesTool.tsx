'use client';

import { DownloadIcon, FileArchiveIcon } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { PdfWorkspace } from '@/components/pdf/PdfWorkspace';
import { PrivacyLine, ToolMessages } from '@/components/pdf/shared';
import { usePdfWorkspace } from '@/components/pdf/workspace';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { downloadBlob, downloadBytes } from '@/lib/pdf/browser';
import { type ExtractedImage, extractPdfImages } from '@/lib/pdf/extract';
import { pluralize } from '@/lib/pdf/options';
import { createZipBytes } from '@/lib/pdf/pdf-ops';
import { baseName, describeFileError, formatBytes } from '@/lib/pdf/pdf-utils';

interface PreviewItem {
  readonly image: ExtractedImage;
  readonly url: string;
}

export default function ExtractImagesTool() {
  const rangeId = useId();
  const ws = usePdfWorkspace();
  const file = ws.activeFile;
  const [rangeText, setRangeText] = useState('');
  const [items, setItems] = useState<PreviewItem[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  // Revoke preview URLs when the list changes or the tool unmounts.
  useEffect(
    () => () => {
      for (const item of items ?? []) URL.revokeObjectURL(item.url);
    },
    [items],
  );

  const [trackedId, setTrackedId] = useState(ws.activeFileId);
  if (trackedId !== ws.activeFileId) {
    setTrackedId(ws.activeFileId);
    setItems(null);
    setError(null);
    setStatus(null);
  }

  const ready = file !== null && file.pageCount !== null && file.error === undefined;

  async function handleExtract() {
    if (!file || !ready) return;
    setBusy(true);
    setError(null);
    setItems(null);
    setProgress(0);
    setStatus('Looking for images in your browser...');
    try {
      const images = await extractPdfImages(file.bytes, file.name, {
        rangeText,
        onProgress: (current, total) => setProgress(Math.round((current / total) * 100)),
      });
      setItems(images.map((image) => ({ image, url: URL.createObjectURL(image.blob) })));
      setStatus(
        images.length === 0
          ? 'No embedded images found. To save whole pages as pictures, use PDF to images.'
          : `Found ${pluralize(images.length, 'image')}.`,
      );
    } catch (err) {
      setError(describeFileError(err, file.name));
      setStatus(null);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  async function handleZip() {
    if (!file || !items || items.length === 0) return;
    try {
      const zip = await createZipBytes(
        items.map((item) => ({ name: item.image.fileName, bytes: item.image.bytes })),
      );
      downloadBytes(zip, `${baseName(file.name)}-images.zip`, 'application/zip');
    } catch (err) {
      setError(describeFileError(err));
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
          <div className="sm:col-span-2">
            <Button type="button" size="lg" disabled={busy} onClick={() => void handleExtract()}>
              {busy ? 'Extracting...' : 'Extract images'}
            </Button>
          </div>
        </div>
      )}

      {items && items.length > 0 && (
        <section className="space-y-3" aria-label="Extracted images">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Images ({items.length})</h2>
            <Button type="button" onClick={() => void handleZip()}>
              <FileArchiveIcon aria-hidden="true" />
              Download all as ZIP
            </Button>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {items.map(({ image, url }) => (
              <li key={image.id} className="flex flex-col gap-2 rounded-lg border p-2">
                <span className="flex aspect-square items-center justify-center overflow-hidden rounded-md bg-muted/40">
                  {/* biome-ignore lint/performance/noImgElement: local object URL preview, static export */}
                  <img
                    src={url}
                    alt={`From page ${image.pageNumber}, ${image.fileName}`}
                    className="max-h-full max-w-full object-contain"
                  />
                </span>
                <span className="text-sm">
                  <span className="block truncate font-medium">{image.fileName}</span>
                  <span className="text-muted-foreground">
                    Page {image.pageNumber} · {image.width} × {image.height} ·{' '}
                    {formatBytes(image.bytes.byteLength)}
                  </span>
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => downloadBlob(image.blob, image.fileName)}
                >
                  <DownloadIcon aria-hidden="true" />
                  Download <span className="sr-only">{image.fileName}</span>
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
