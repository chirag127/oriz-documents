'use client';

import { DownloadIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { PdfWorkspace } from '@/components/pdf/PdfWorkspace';
import { PrivacyLine, ToolMessages } from '@/components/pdf/shared';
import { usePdfWorkspace } from '@/components/pdf/workspace';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { downloadBytes } from '@/lib/pdf/browser';
import type { PdfFormFieldInfo, TextOverlay } from '@/lib/pdf/forms';
import { baseName, describeFileError } from '@/lib/pdf/pdf-utils';

export default function FillFormsTool() {
  const flattenId = useId();
  const ws = usePdfWorkspace();
  const file = ws.activeFile;
  const ready = file !== null && file.pageCount !== null && file.error === undefined;
  const [fields, setFields] = useState<PdfFormFieldInfo[] | null>(null);
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [overlays, setOverlays] = useState<TextOverlay[]>([]);
  const [flatten, setFlatten] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const fileId = file?.id;
  const bytes = file?.bytes;
  useEffect(() => {
    setFields(null);
    setValues({});
    setOverlays([]);
    if (!fileId || !bytes || !ready) return;
    let alive = true;
    import('@/lib/pdf/forms')
      .then(({ inspectPdfFormFields }) => inspectPdfFormFields(bytes))
      .then((list) => {
        if (!alive) return;
        setFields(list);
        setValues(Object.fromEntries(list.map((f) => [f.name, f.value])));
      })
      .catch((err: unknown) => alive && setError(describeFileError(err)));
    return () => {
      alive = false;
    };
  }, [fileId, bytes, ready]);

  function addOverlay() {
    setOverlays((prev) => [
      ...prev,
      { id: `ov-${Date.now()}`, pageNumber: 1, x: 0.1, y: 0.1, text: '', fontSize: 12 },
    ]);
  }

  function patchOverlay(id: string, patch: Partial<TextOverlay>) {
    setOverlays((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  }

  async function handleDownload() {
    if (!file) return;
    setBusy(true);
    setError(null);
    setStatus('Filling in your browser...');
    try {
      const { fillPdfFormBytes } = await import('@/lib/pdf/forms');
      const out = await fillPdfFormBytes(file.bytes, { values, flatten, overlays });
      downloadBytes(out, `${baseName(file.name)}-filled.pdf`, 'application/pdf');
      setStatus('Done. Your download has started.');
    } catch (err) {
      setError(describeFileError(err, file.name));
      setStatus(null);
    } finally {
      setBusy(false);
    }
  }

  const pageCount = file?.pageCount ?? 1;
  const editable = fields?.filter((f) => f.kind !== 'unsupported') ?? [];

  return (
    <div className="space-y-6">
      <PdfWorkspace disabled={busy} />

      {file && ready && fields && (
        <div className="space-y-6">
          <section aria-label="Form fields" className="space-y-3">
            <h2 className="text-lg font-semibold">Form fields ({editable.length})</h2>
            {editable.length === 0 && (
              <p className="text-sm text-muted-foreground">
                This PDF has no fillable fields. Use Add text below to type onto the pages.
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {editable.map((field, index) => {
                const id = `field-${index}`;
                const value = values[field.name];
                if (field.kind === 'checkbox') {
                  return (
                    <div key={field.name} className="flex items-center gap-2">
                      <input
                        id={id}
                        type="checkbox"
                        className="size-4 accent-primary"
                        disabled={field.readOnly}
                        checked={value === true}
                        onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.checked }))}
                      />
                      <Label htmlFor={id}>{field.name}</Label>
                    </div>
                  );
                }
                if (field.options) {
                  return (
                    <div key={field.name} className="grid gap-2">
                      <Label htmlFor={id}>{field.name}</Label>
                      <NativeSelect
                        id={id}
                        className="w-full"
                        disabled={field.readOnly}
                        value={typeof value === 'string' ? value : ''}
                        onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}
                      >
                        <NativeSelectOption value="">(none)</NativeSelectOption>
                        {field.options.map((opt) => (
                          <NativeSelectOption key={opt} value={opt}>
                            {opt}
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>
                    </div>
                  );
                }
                return (
                  <div key={field.name} className="grid gap-2">
                    <Label htmlFor={id}>{field.name}</Label>
                    {field.multiline ? (
                      <Textarea
                        id={id}
                        disabled={field.readOnly}
                        value={typeof value === 'string' ? value : ''}
                        onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}
                      />
                    ) : (
                      <Input
                        id={id}
                        disabled={field.readOnly}
                        value={typeof value === 'string' ? value : ''}
                        onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section aria-label="Text on page" className="space-y-3">
            <h2 className="text-lg font-semibold">Add text</h2>
            <p className="text-sm text-muted-foreground">
              Position is a percentage from the top-left corner of the page.
            </p>
            {overlays.map((o, i) => (
              <div
                key={o.id}
                className="grid items-end gap-2 rounded-lg border p-3 sm:grid-cols-[2fr_repeat(4,1fr)_auto]"
              >
                <div className="grid gap-1">
                  <Label htmlFor={`${o.id}-t`}>Text {i + 1}</Label>
                  <Input
                    id={`${o.id}-t`}
                    value={o.text}
                    onChange={(e) => patchOverlay(o.id, { text: e.target.value })}
                  />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor={`${o.id}-p`}>Page</Label>
                  <Input
                    id={`${o.id}-p`}
                    type="number"
                    min={1}
                    max={pageCount}
                    value={o.pageNumber}
                    onChange={(e) => patchOverlay(o.id, { pageNumber: Number(e.target.value) || 1 })}
                  />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor={`${o.id}-x`}>Left %</Label>
                  <Input
                    id={`${o.id}-x`}
                    type="number"
                    min={0}
                    max={100}
                    value={Math.round(o.x * 100)}
                    onChange={(e) => patchOverlay(o.id, { x: Number(e.target.value) / 100 })}
                  />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor={`${o.id}-y`}>Top %</Label>
                  <Input
                    id={`${o.id}-y`}
                    type="number"
                    min={0}
                    max={100}
                    value={Math.round(o.y * 100)}
                    onChange={(e) => patchOverlay(o.id, { y: Number(e.target.value) / 100 })}
                  />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor={`${o.id}-s`}>Size</Label>
                  <Input
                    id={`${o.id}-s`}
                    type="number"
                    min={8}
                    max={48}
                    value={o.fontSize}
                    onChange={(e) => patchOverlay(o.id, { fontSize: Number(e.target.value) || 12 })}
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove text ${i + 1}`}
                  onClick={() => setOverlays((prev) => prev.filter((x) => x.id !== o.id))}
                >
                  <Trash2Icon aria-hidden="true" />
                </Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={addOverlay}>
              <PlusIcon aria-hidden="true" />
              Add text
            </Button>
          </section>

          <div className="flex items-center gap-2">
            <input
              id={flattenId}
              type="checkbox"
              className="size-4 accent-primary"
              checked={flatten}
              onChange={(e) => setFlatten(e.target.checked)}
            />
            <Label htmlFor={flattenId}>Flatten the form (values can no longer be edited)</Label>
          </div>

          <Button type="button" size="lg" disabled={busy} onClick={() => void handleDownload()}>
            <DownloadIcon aria-hidden="true" />
            {busy ? 'Filling...' : 'Download filled PDF'}
          </Button>
        </div>
      )}

      <ToolMessages error={error} status={status} />
      <PrivacyLine />
    </div>
  );
}
