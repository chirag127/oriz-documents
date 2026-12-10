'use client';

import { useId, useState } from 'react';
import { PdfWorkspace } from '@/components/pdf/PdfWorkspace';
import { PrivacyLine, ToolMessages } from '@/components/pdf/shared';
import { usePdfWorkspace } from '@/components/pdf/workspace';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { downloadBytes } from '@/lib/pdf/browser';
import { pluralize, sanitizeFileStem } from '@/lib/pdf/options';
import { mergePdfBytes } from '@/lib/pdf/pdf-ops';
import { describeFileError, formatBytes } from '@/lib/pdf/pdf-utils';

export default function MergeTool() {
  const nameId = useId();
  const ws = usePdfWorkspace();
  const [outputName, setOutputName] = useState('merged');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const count = ws.files.length;
  const totalPages = ws.files.reduce((sum, file) => sum + (file.pageCount ?? 0), 0);
  const unreadable = ws.files.filter((file) => file.error !== undefined);

  async function handleMerge() {
    if (count < 2) {
      setError('Add at least two PDF files to merge.');
      return;
    }
    if (unreadable.length > 0) {
      setError('Remove the files that could not be read, then merge again.');
      return;
    }
    setBusy(true);
    setError(null);
    setStatus('Joining pages in your browser...');
    try {
      const merged = await mergePdfBytes(ws.files.map((file) => file.bytes));
      const fileName = `${sanitizeFileStem(outputName, 'merged')}.pdf`;
      downloadBytes(merged, fileName, 'application/pdf');
      setStatus(`Done. Saved ${fileName} (${formatBytes(merged.byteLength)}).`);
    } catch (err) {
      setError(describeFileError(err));
      setStatus(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PdfWorkspace
        multiple
        reorderable
        disabled={busy}
        hint="Pick two or more files. Use the arrows to set the order. Files carry over when you switch PDF tools."
      />

      {count > 0 && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Merge order is top to bottom: {pluralize(count, 'file')}
            {totalPages > 0 ? `, ${pluralize(totalPages, 'page')}` : ''}.
            {count < 2 ? ' Add at least one more PDF to merge.' : ''}
          </p>
          {unreadable.length > 0 && (
            <p className="text-sm text-destructive">
              {pluralize(unreadable.length, 'file')} could not be read. Remove{' '}
              {unreadable.length === 1 ? 'it' : 'them'} to merge.
            </p>
          )}

          <div className="grid gap-2 sm:max-w-sm">
            <Label htmlFor={nameId}>Output file name</Label>
            <Input id={nameId} value={outputName} onChange={(event) => setOutputName(event.target.value)} />
          </div>

          <Button
            type="button"
            size="lg"
            disabled={busy || count < 2 || unreadable.length > 0}
            onClick={() => void handleMerge()}
          >
            {busy ? 'Merging...' : `Merge ${count} PDFs`}
          </Button>
        </div>
      )}

      <ToolMessages error={error} status={status} />
      <PrivacyLine />
    </div>
  );
}
