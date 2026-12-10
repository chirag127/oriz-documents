'use client';

import { DownloadIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { PdfWorkspace } from '@/components/pdf/PdfWorkspace';
import { PrivacyLine, ToolMessages } from '@/components/pdf/shared';
import { usePdfWorkspace } from '@/components/pdf/workspace';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import type { PageNumberFormat, PageNumberPosition } from '@/lib/pdf/annotate-ops';
import { downloadBytes } from '@/lib/pdf/browser';
import { baseName, describeFileError } from '@/lib/pdf/pdf-utils';

const POSITIONS: readonly { value: PageNumberPosition; label: string }[] = [
  { value: 'bottom-center', label: 'Bottom center' },
  { value: 'bottom-right', label: 'Bottom right' },
  { value: 'bottom-left', label: 'Bottom left' },
  { value: 'top-center', label: 'Top center' },
  { value: 'top-right', label: 'Top right' },
  { value: 'top-left', label: 'Top left' },
];

const FORMATS: readonly { value: PageNumberFormat; label: string }[] = [
  { value: 'number', label: '1' },
  { value: 'page-n', label: 'Page 1' },
  { value: 'n-of-total', label: '1 / 10' },
  { value: 'page-n-of-total', label: 'Page 1 of 10' },
];

export default function WatermarkTool() {
  const id = useId();
  const ws = usePdfWorkspace();
  const file = ws.activeFile;
  const ready = file !== null && file.pageCount !== null && file.error === undefined;
  const [numbersOn, setNumbersOn] = useState(true);
  const [position, setPosition] = useState<PageNumberPosition>('bottom-center');
  const [format, setFormat] = useState<PageNumberFormat>('page-n-of-total');
  const [startAt, setStartAt] = useState(1);
  const [skipFirst, setSkipFirst] = useState(false);
  const [wmText, setWmText] = useState('');
  const [wmSize, setWmSize] = useState(56);
  const [wmOpacity, setWmOpacity] = useState(20);
  const [wmAngle, setWmAngle] = useState(45);
  const [wmColor, setWmColor] = useState('#888888');
  const [rangeText, setRangeText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function handleDownload() {
    if (!file) return;
    setBusy(true);
    setError(null);
    setStatus('Stamping in your browser...');
    try {
      const { stampPdfBytes } = await import('@/lib/pdf/annotate-ops');
      const out = await stampPdfBytes(file.bytes, {
        rangeText,
        pageNumbers: {
          enabled: numbersOn,
          position,
          format,
          startAt,
          fontSize: 11,
          marginPt: 24,
          skipFirstPage: skipFirst,
          colorHex: '#333333',
        },
        watermark: {
          enabled: wmText.trim().length > 0,
          text: wmText,
          fontSize: wmSize,
          opacity: wmOpacity / 100,
          angleDeg: wmAngle,
          colorHex: wmColor,
        },
      });
      downloadBytes(out, `${baseName(file.name)}-stamped.pdf`, 'application/pdf');
      setStatus('Done. Your download has started.');
    } catch (err) {
      setError(describeFileError(err, file.name));
      setStatus(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PdfWorkspace disabled={busy} />

      {file && ready && (
        <div className="space-y-6">
          <fieldset className="space-y-3 rounded-lg border p-4">
            <legend className="px-1 text-sm font-semibold">Page numbers</legend>
            <div className="flex items-center gap-2">
              <input
                id={`${id}-on`}
                type="checkbox"
                className="size-4 accent-primary"
                checked={numbersOn}
                onChange={(e) => setNumbersOn(e.target.checked)}
              />
              <Label htmlFor={`${id}-on`}>Add page numbers</Label>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="grid gap-2">
                <Label htmlFor={`${id}-pos`}>Position</Label>
                <NativeSelect
                  id={`${id}-pos`}
                  className="w-full"
                  value={position}
                  onChange={(e) => setPosition(e.target.value as PageNumberPosition)}
                >
                  {POSITIONS.map((p) => (
                    <NativeSelectOption key={p.value} value={p.value}>
                      {p.label}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
              <div className="grid gap-2">
                <Label htmlFor={`${id}-fmt`}>Format</Label>
                <NativeSelect
                  id={`${id}-fmt`}
                  className="w-full"
                  value={format}
                  onChange={(e) => setFormat(e.target.value as PageNumberFormat)}
                >
                  {FORMATS.map((f) => (
                    <NativeSelectOption key={f.value} value={f.value}>
                      {f.label}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
              <div className="grid gap-2">
                <Label htmlFor={`${id}-start`}>Start at</Label>
                <Input
                  id={`${id}-start`}
                  type="number"
                  min={0}
                  value={startAt}
                  onChange={(e) => setStartAt(Number(e.target.value) || 1)}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                id={`${id}-skip`}
                type="checkbox"
                className="size-4 accent-primary"
                checked={skipFirst}
                onChange={(e) => setSkipFirst(e.target.checked)}
              />
              <Label htmlFor={`${id}-skip`}>Skip first page (cover)</Label>
            </div>
          </fieldset>

          <fieldset className="space-y-3 rounded-lg border p-4">
            <legend className="px-1 text-sm font-semibold">Text watermark</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor={`${id}-wm`}>Watermark text (leave empty for none)</Label>
                <Input
                  id={`${id}-wm`}
                  value={wmText}
                  placeholder="CONFIDENTIAL"
                  onChange={(e) => setWmText(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor={`${id}-col`}>Color</Label>
                <Input
                  id={`${id}-col`}
                  type="color"
                  className="h-9 w-20 p-1"
                  value={wmColor}
                  onChange={(e) => setWmColor(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor={`${id}-size`}>Size: {wmSize} pt</Label>
                <input
                  id={`${id}-size`}
                  type="range"
                  min={16}
                  max={120}
                  value={wmSize}
                  onChange={(e) => setWmSize(Number(e.target.value))}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor={`${id}-op`}>Opacity: {wmOpacity}%</Label>
                <input
                  id={`${id}-op`}
                  type="range"
                  min={5}
                  max={100}
                  value={wmOpacity}
                  onChange={(e) => setWmOpacity(Number(e.target.value))}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor={`${id}-ang`}>Angle: {wmAngle} degrees</Label>
                <input
                  id={`${id}-ang`}
                  type="range"
                  min={-90}
                  max={90}
                  value={wmAngle}
                  onChange={(e) => setWmAngle(Number(e.target.value))}
                />
              </div>
            </div>
          </fieldset>

          <div className="grid max-w-sm gap-2">
            <Label htmlFor={`${id}-range`}>Pages (optional)</Label>
            <Input
              id={`${id}-range`}
              value={rangeText}
              placeholder="All pages, or for example 2-10"
              onChange={(e) => setRangeText(e.target.value)}
            />
          </div>

          <Button type="button" size="lg" disabled={busy} onClick={() => void handleDownload()}>
            <DownloadIcon aria-hidden="true" />
            {busy ? 'Stamping...' : 'Download stamped PDF'}
          </Button>
        </div>
      )}

      <ToolMessages error={error} status={status} />
      <PrivacyLine />
    </div>
  );
}
