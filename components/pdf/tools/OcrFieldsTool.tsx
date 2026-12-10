'use client';

import { CopyIcon, DownloadIcon, FileTextIcon, ScanTextIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { PdfWorkspace } from '@/components/pdf/PdfWorkspace';
import { PrivacyLine, ToolMessages } from '@/components/pdf/shared';
import { usePdfWorkspace } from '@/components/pdf/workspace';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { downloadText } from '@/lib/pdf/browser';
import { type ExtractedField, extractDocumentFields, fieldsToCsv, TESSERACT_ASSET_MB } from '@/lib/pdf/ocr';
import { baseName, describeFileError } from '@/lib/pdf/pdf-utils';

export default function OcrFieldsTool() {
  const ids = { range: useId(), text: useId() };
  const ws = usePdfWorkspace();
  const file = ws.activeFile;
  const ready = file !== null && file.pageCount !== null && file.error === undefined;
  const [rangeText, setRangeText] = useState('');
  const [text, setText] = useState('');
  const [fields, setFields] = useState<ExtractedField[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  function apply(nextText: string) {
    setText(nextText);
    setFields(extractDocumentFields(nextText));
  }

  async function readTextLayer() {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const { extractPdfText } = await import('@/lib/pdf/extract');
      const result = await extractPdfText(file.bytes, { rangeText });
      apply(result.fullText);
      setStatus(
        result.fullText.trim()
          ? 'Read the text layer. Fields are listed below.'
          : 'This PDF has no text layer. Use Run OCR for scanned pages.',
      );
    } catch (err) {
      setError(describeFileError(err, file.name));
    } finally {
      setBusy(false);
    }
  }

  async function runOcr() {
    if (!file) return;
    setBusy(true);
    setError(null);
    setProgress(0);
    setStatus('Loading the OCR engine...');
    try {
      const { ocrPdfPages } = await import('@/lib/pdf/ocr');
      const pages = await ocrPdfPages(file.bytes, {
        rangeText,
        onProgress: (p) => {
          setProgress(p.percent);
          setStatus(`Page ${p.page} of ${p.total}: ${p.stage}`);
        },
      });
      apply(pages.map((p) => `--- Page ${p.pageNumber} ---\n${p.text}`).join('\n\n'));
      const avg = pages.length ? Math.round(pages.reduce((s, p) => s + p.confidence, 0) / pages.length) : 0;
      setStatus(
        `OCR finished for ${pages.length} page${pages.length === 1 ? '' : 's'} (confidence ${avg}%).`,
      );
    } catch (err) {
      setError(describeFileError(err, file.name));
      setStatus(null);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  return (
    <div className="space-y-6">
      <PdfWorkspace disabled={busy} />

      {file && ready && (
        <div className="space-y-5">
          <div className="grid max-w-sm gap-2">
            <Label htmlFor={ids.range}>Pages (optional)</Label>
            <Input
              id={ids.range}
              value={rangeText}
              placeholder="All pages, or for example 1-2"
              onChange={(e) => setRangeText(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="lg" disabled={busy} onClick={() => void runOcr()}>
              <ScanTextIcon aria-hidden="true" />
              Run OCR
            </Button>
            <Button
              type="button"
              size="lg"
              variant="outline"
              disabled={busy}
              onClick={() => void readTextLayer()}
            >
              <FileTextIcon aria-hidden="true" />
              Read text layer (digital PDFs)
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            OCR runs on this device with Tesseract. The engine and English data (about {TESSERACT_ASSET_MB}{' '}
            MB) download once from this site after you select Run OCR, then stay cached.
          </p>
        </div>
      )}

      {fields.length > 0 && (
        <section aria-label="Detected fields" className="space-y-3">
          <h2 className="text-lg font-semibold">Detected fields ({fields.length})</h2>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left">
                <tr>
                  <th scope="col" className="px-3 py-2">
                    Field
                  </th>
                  <th scope="col" className="px-3 py-2">
                    Value
                  </th>
                  <th scope="col" className="px-3 py-2">
                    Note
                  </th>
                </tr>
              </thead>
              <tbody>
                {fields.map((f) => (
                  <tr key={`${f.kind}:${f.value}`} className="border-t">
                    <td className="px-3 py-2">{f.label}</td>
                    <td className="px-3 py-2 font-mono">{f.value}</td>
                    <td className="px-3 py-2 text-muted-foreground">{f.note ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                void navigator.clipboard?.writeText(fields.map((f) => `${f.label}: ${f.value}`).join('\n'))
              }
            >
              <CopyIcon aria-hidden="true" />
              Copy fields
            </Button>
            <Button
              type="button"
              onClick={() =>
                file &&
                downloadText(
                  fieldsToCsv(fields),
                  `${baseName(file.name)}-fields.csv`,
                  'text/csv;charset=utf-8',
                )
              }
            >
              <DownloadIcon aria-hidden="true" />
              Download CSV
            </Button>
          </div>
        </section>
      )}

      {text && (
        <div className="grid gap-2">
          <Label htmlFor={ids.text}>Recognized text (edit to re-detect fields)</Label>
          <Textarea
            id={ids.text}
            rows={12}
            className="font-mono"
            value={text}
            onChange={(e) => apply(e.target.value)}
          />
        </div>
      )}

      <ToolMessages error={error} status={status} progress={progress} />
      <PrivacyLine />
    </div>
  );
}
