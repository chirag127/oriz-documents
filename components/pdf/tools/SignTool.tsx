'use client';

import { DownloadIcon, EraserIcon } from 'lucide-react';
import { type PointerEvent, useId, useRef, useState } from 'react';
import { PdfWorkspace } from '@/components/pdf/PdfWorkspace';
import { PrivacyLine, ToolMessages } from '@/components/pdf/shared';
import { usePdfWorkspace } from '@/components/pdf/workspace';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import type { NormalizedBox } from '@/lib/pdf/annotate-ops';
import { canvasToBlob, downloadBytes } from '@/lib/pdf/browser';
import { baseName, describeFileError, parsePageRanges } from '@/lib/pdf/pdf-utils';

type Mode = 'draw' | 'type' | 'upload';
type Spot = 'bottom-right' | 'bottom-left' | 'bottom-center' | 'top-right' | 'top-left';

const SPOTS: Readonly<Record<Spot, { label: string; box: NormalizedBox }>> = {
  'bottom-right': { label: 'Bottom right', box: { x: 0.58, y: 0.8, width: 0.34, height: 0.09 } },
  'bottom-left': { label: 'Bottom left', box: { x: 0.08, y: 0.8, width: 0.34, height: 0.09 } },
  'bottom-center': { label: 'Bottom center', box: { x: 0.33, y: 0.8, width: 0.34, height: 0.09 } },
  'top-right': { label: 'Top right', box: { x: 0.58, y: 0.06, width: 0.34, height: 0.09 } },
  'top-left': { label: 'Top left', box: { x: 0.08, y: 0.06, width: 0.34, height: 0.09 } },
};

async function fileToPng(file: File): Promise<Uint8Array> {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not open a 2D canvas in this browser.');
    ctx.drawImage(bitmap, 0, 0);
    return new Uint8Array(await (await canvasToBlob(canvas, 'image/png')).arrayBuffer());
  } finally {
    bitmap.close();
  }
}

export default function SignTool() {
  const ids = { typed: useId(), pages: useId(), spot: useId(), caption: useId(), upload: useId() };
  const ws = usePdfWorkspace();
  const file = ws.activeFile;
  const ready = file !== null && file.pageCount !== null && file.error === undefined;
  const [mode, setMode] = useState<Mode>('draw');
  const [typed, setTyped] = useState('');
  const [upload, setUpload] = useState<Uint8Array | null>(null);
  const [drawn, setDrawn] = useState(false);
  const [pagesText, setPagesText] = useState('');
  const [spot, setSpot] = useState<Spot>('bottom-right');
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onDown(event: PointerEvent<HTMLCanvasElement>) {
    const ctx = event.currentTarget.getContext('2d');
    if (!ctx) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#11245a';
    drawing.current = true;
    const p = point(event);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  }

  function onMove(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const ctx = event.currentTarget.getContext('2d');
    if (!ctx) return;
    const p = point(event);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    setDrawn(true);
  }

  function clearPad() {
    const canvas = canvasRef.current;
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    setDrawn(false);
  }

  async function handleSign() {
    if (!file || !ready || file.pageCount === null) return;
    setError(null);
    let pages: number[] = [file.pageCount];
    if (pagesText.trim()) {
      const parsed = parsePageRanges(pagesText, file.pageCount);
      if (!parsed.ok) {
        setError(parsed.error);
        return;
      }
      pages = Array.from(new Set(parsed.groups.flat()));
    }
    setBusy(true);
    setStatus('Signing in your browser...');
    try {
      let imageBytes: Uint8Array | undefined;
      if (mode === 'draw') {
        const canvas = canvasRef.current;
        if (!canvas || !drawn) throw new Error('Draw your signature in the box first.');
        imageBytes = new Uint8Array(await (await canvasToBlob(canvas, 'image/png')).arrayBuffer());
      } else if (mode === 'upload') {
        if (!upload) throw new Error('Upload a signature image first.');
        imageBytes = upload;
      }
      const { signPdfBytes } = await import('@/lib/pdf/annotate-ops');
      const out = await signPdfBytes(file.bytes, {
        pages,
        imageBytes,
        typedText: mode === 'type' ? typed : undefined,
        caption: caption.trim() || undefined,
        box: SPOTS[spot].box,
      });
      downloadBytes(out, `${baseName(file.name)}-signed.pdf`, 'application/pdf');
      setStatus(`Signed ${pages.length} page${pages.length === 1 ? '' : 's'}. Your download has started.`);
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
        <div className="space-y-5">
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Signature type</legend>
            <div className="flex flex-wrap gap-2">
              {(['draw', 'type', 'upload'] as const).map((m) => (
                <Button
                  key={m}
                  type="button"
                  size="sm"
                  variant={mode === m ? 'default' : 'outline'}
                  aria-pressed={mode === m}
                  onClick={() => setMode(m)}
                >
                  {m === 'draw' ? 'Draw' : m === 'type' ? 'Type' : 'Upload image'}
                </Button>
              ))}
            </div>
          </fieldset>

          {mode === 'draw' && (
            <div className="space-y-2">
              <canvas
                ref={canvasRef}
                width={600}
                height={180}
                aria-label="Signature drawing pad. Draw with a mouse, pen or finger."
                className="h-36 w-full max-w-xl touch-none rounded-lg border-2 border-dashed bg-white"
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={() => {
                  drawing.current = false;
                }}
              />
              <Button type="button" size="sm" variant="ghost" onClick={clearPad}>
                <EraserIcon aria-hidden="true" />
                Clear
              </Button>
            </div>
          )}
          {mode === 'type' && (
            <div className="grid max-w-md gap-2">
              <Label htmlFor={ids.typed}>Your name as signature</Label>
              <Input id={ids.typed} value={typed} onChange={(e) => setTyped(e.target.value)} />
            </div>
          )}
          {mode === 'upload' && (
            <div className="grid max-w-md gap-2">
              <Label htmlFor={ids.upload}>Signature image (PNG with transparent background works best)</Label>
              <Input
                id={ids.upload}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    setUpload(await fileToPng(f));
                  } catch {
                    setError('Could not read that image.');
                  }
                }}
              />
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="grid gap-2">
              <Label htmlFor={ids.pages}>Pages (default: last page)</Label>
              <Input
                id={ids.pages}
                value={pagesText}
                placeholder="For example 1, 3-4"
                onChange={(e) => setPagesText(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor={ids.spot}>Position</Label>
              <NativeSelect
                id={ids.spot}
                className="w-full"
                value={spot}
                onChange={(e) => setSpot(e.target.value as Spot)}
              >
                {(Object.keys(SPOTS) as Spot[]).map((key) => (
                  <NativeSelectOption key={key} value={key}>
                    {SPOTS[key].label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-2">
              <Label htmlFor={ids.caption}>Caption (optional)</Label>
              <Input
                id={ids.caption}
                value={caption}
                placeholder="Name, date"
                onChange={(e) => setCaption(e.target.value)}
              />
            </div>
          </div>

          <Button type="button" size="lg" disabled={busy} onClick={() => void handleSign()}>
            <DownloadIcon aria-hidden="true" />
            {busy ? 'Signing...' : 'Download signed PDF'}
          </Button>
          <p className="text-xs text-muted-foreground">
            This adds a visible signature image. It is not a certificate-based digital signature.
          </p>
        </div>
      )}

      <ToolMessages error={error} status={status} />
      <PrivacyLine />
    </div>
  );
}
