'use client';

import { ArrowDownIcon, ArrowUpIcon, Trash2Icon } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { FileDrop, PrivacyLine, ToolMessages } from '@/components/pdf/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { downloadBytes, type NormalizedPdfImage, normalizeImageForPdf } from '@/lib/pdf/browser';
import { isImageFile, pluralize, sanitizeFileStem } from '@/lib/pdf/options';
import { imagesToPdfBytes, type PdfPageSizeMode } from '@/lib/pdf/pdf-ops';
import { describeFileError, formatBytes, moveItem } from '@/lib/pdf/pdf-utils';

interface QueuedImage {
  readonly id: string;
  readonly file: File;
  readonly url: string;
}

export default function ImagesToPdfTool() {
  const sizeId = useId();
  const marginId = useId();
  const nameId = useId();
  const counter = useRef(0);
  const itemsRef = useRef<QueuedImage[]>([]);
  const [items, setItems] = useState<QueuedImage[]>([]);
  const [pageMode, setPageMode] = useState<PdfPageSizeMode>('a4-portrait');
  const [margin, setMargin] = useState('24');
  const [outputName, setOutputName] = useState('images');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  itemsRef.current = items;
  useEffect(
    () => () => {
      for (const item of itemsRef.current) URL.revokeObjectURL(item.url);
    },
    [],
  );

  function addFiles(files: File[]) {
    setError(null);
    setStatus(null);
    const images = files.filter(isImageFile);
    if (images.length < files.length) setError('Only image files can be added. Other files were skipped.');
    const added = images.map((file) => {
      counter.current += 1;
      return { id: `img-${counter.current}`, file, url: URL.createObjectURL(file) };
    });
    setItems((prev) => [...prev, ...added]);
  }

  function remove(id: string) {
    const target = items.find((item) => item.id === id);
    if (target) URL.revokeObjectURL(target.url);
    setItems((prev) => prev.filter((item) => item.id !== id));
  }

  function clearAll() {
    for (const item of items) URL.revokeObjectURL(item.url);
    setItems([]);
    setError(null);
    setStatus(null);
  }

  async function handleCreate() {
    if (items.length === 0) {
      setError('Add at least one image.');
      return;
    }
    setBusy(true);
    setError(null);
    setStatus('Preparing images...');
    try {
      const inputs: NormalizedPdfImage[] = [];
      for (const item of items) {
        try {
          inputs.push(await normalizeImageForPdf(item.file));
        } catch (err) {
          throw new Error(describeFileError(err, item.file.name));
        }
      }
      setStatus('Building the PDF...');
      const pdf = await imagesToPdfBytes(inputs, pageMode, Number(margin));
      const fileName = `${sanitizeFileStem(outputName, 'images')}.pdf`;
      downloadBytes(pdf, fileName, 'application/pdf');
      setStatus(
        `Done. Saved ${fileName} with ${pluralize(inputs.length, 'page')} (${formatBytes(pdf.byteLength)}).`,
      );
    } catch (err) {
      setError(describeFileError(err));
      setStatus(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <FileDrop
        accept="image/jpeg,image/png,image/webp,image/gif,image/bmp"
        multiple
        disabled={busy}
        testId="images-input"
        label="Choose images or drop them here"
        hint="JPG, PNG and WebP. Each image becomes one page."
        onFiles={addFiles}
      />

      {items.length > 0 && (
        <section className="space-y-4" aria-label="Images in page order">
          <h2 className="text-lg font-semibold">Pages in order ({items.length})</h2>
          <ol className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {items.map((item, index) => (
              <li key={item.id} className="space-y-2 rounded-lg border p-2">
                {/* biome-ignore lint/performance/noImgElement: local object URL preview, static export */}
                <img
                  src={item.url}
                  alt={`Page ${index + 1}: ${item.file.name}`}
                  className="aspect-[3/4] w-full rounded border bg-muted object-contain"
                />
                <p className="truncate text-sm font-medium">
                  {index + 1}. {item.file.name}
                </p>
                <p className="text-xs text-muted-foreground">{formatBytes(item.file.size)}</p>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label={`Move ${item.file.name} earlier`}
                    title="Move earlier"
                    disabled={index === 0 || busy}
                    onClick={() => setItems((prev) => moveItem(prev, index, index - 1))}
                  >
                    <ArrowUpIcon aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label={`Move ${item.file.name} later`}
                    title="Move later"
                    disabled={index === items.length - 1 || busy}
                    onClick={() => setItems((prev) => moveItem(prev, index, index + 1))}
                  >
                    <ArrowDownIcon aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="icon-sm"
                    aria-label={`Remove ${item.file.name}`}
                    title="Remove"
                    disabled={busy}
                    onClick={() => remove(item.id)}
                  >
                    <Trash2Icon aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ol>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="grid gap-2">
              <Label htmlFor={sizeId}>Page size</Label>
              <NativeSelect
                id={sizeId}
                className="w-full"
                value={pageMode}
                onChange={(event) => setPageMode(event.target.value as PdfPageSizeMode)}
              >
                <NativeSelectOption value="a4-portrait">A4 portrait</NativeSelectOption>
                <NativeSelectOption value="a4-landscape">A4 landscape</NativeSelectOption>
                <NativeSelectOption value="letter-portrait">US Letter portrait</NativeSelectOption>
                <NativeSelectOption value="fit-image">Fit to image (no border)</NativeSelectOption>
              </NativeSelect>
            </div>
            <div className="grid gap-2">
              <Label htmlFor={marginId}>Margin</Label>
              <NativeSelect
                id={marginId}
                className="w-full"
                value={margin}
                disabled={pageMode === 'fit-image'}
                onChange={(event) => setMargin(event.target.value)}
              >
                <NativeSelectOption value="0">None</NativeSelectOption>
                <NativeSelectOption value="12">Small (4 mm)</NativeSelectOption>
                <NativeSelectOption value="24">Medium (8 mm)</NativeSelectOption>
                <NativeSelectOption value="48">Large (17 mm)</NativeSelectOption>
              </NativeSelect>
            </div>
            <div className="grid gap-2">
              <Label htmlFor={nameId}>Output file name</Label>
              <Input id={nameId} value={outputName} onChange={(event) => setOutputName(event.target.value)} />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" size="lg" disabled={busy} onClick={() => void handleCreate()}>
              {busy ? 'Creating...' : 'Create PDF'}
            </Button>
            <Button type="button" size="lg" variant="outline" disabled={busy} onClick={clearAll}>
              Clear images
            </Button>
          </div>
        </section>
      )}

      <ToolMessages error={error} status={status} />
      <PrivacyLine />
    </div>
  );
}
