'use client';

import { DownloadIcon, SearchIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { PdfWorkspace } from '@/components/pdf/PdfWorkspace';
import { PrivacyLine, ToolMessages } from '@/components/pdf/shared';
import { usePdfWorkspace } from '@/components/pdf/workspace';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { downloadBytes } from '@/lib/pdf/browser';
import { baseName, describeFileError } from '@/lib/pdf/pdf-utils';
import { REDACT_PRESETS, type RedactionRect } from '@/lib/pdf/redact';

export default function RedactTool() {
  const queryId = useId();
  const ws = usePdfWorkspace();
  const file = ws.activeFile;
  const ready = file !== null && file.pageCount !== null && file.error === undefined;
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<RedactionRect[]>([]);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const [trackedId, setTrackedId] = useState(ws.activeFileId);
  if (trackedId !== ws.activeFileId) {
    setTrackedId(ws.activeFileId);
    setHits([]);
    setChosen(new Set());
    setError(null);
    setStatus(null);
  }

  async function find(q: string | RegExp, label: string) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const { findTextRedactionRects } = await import('@/lib/pdf/redact');
      const found = await findTextRedactionRects(file.bytes, q);
      const existing = new Set(hits.map((h) => `${h.pageNumber}:${h.label}:${h.box.x.toFixed(4)}`));
      const fresh = found
        .filter((h) => !existing.has(`${h.pageNumber}:${h.label}:${h.box.x.toFixed(4)}`))
        .map((h, i) => ({ ...h, id: `${h.id}-${Date.now()}-${i}` }));
      setHits((prev) => [...prev, ...fresh]);
      setChosen((prev) => new Set([...prev, ...fresh.map((h) => h.id)]));
      setStatus(
        fresh.length === 0
          ? `No matches for ${label}. Scanned pages need OCR first.`
          : `Found ${fresh.length} match${fresh.length === 1 ? '' : 'es'} for ${label}.`,
      );
    } catch (err) {
      setError(describeFileError(err, file.name));
    } finally {
      setBusy(false);
    }
  }

  async function handleDownload() {
    if (!file) return;
    const selected = hits.filter((h) => chosen.has(h.id));
    setBusy(true);
    setError(null);
    setProgress(0);
    setStatus('Burning redactions into the pages...');
    try {
      const { redactPdfBytes } = await import('@/lib/pdf/redact');
      const out = await redactPdfBytes(file.bytes, selected, {
        onProgress: (c, t) => setProgress(Math.round((c / t) * 100)),
      });
      downloadBytes(out, `${baseName(file.name)}-redacted.pdf`, 'application/pdf');
      setStatus(`Redacted ${selected.length} area${selected.length === 1 ? '' : 's'}. Metadata removed.`);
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
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (query.trim()) void find(query, `"${query.trim()}"`);
            }}
          >
            <div className="grid min-w-60 flex-1 gap-2">
              <Label htmlFor={queryId}>Word or phrase to black out</Label>
              <Input id={queryId} value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <Button type="submit" variant="outline" disabled={busy || !query.trim()}>
              <SearchIcon aria-hidden="true" />
              Find
            </Button>
          </form>

          <div className="space-y-2">
            <p className="text-sm font-medium">Or find common personal data</p>
            <div className="flex flex-wrap gap-2">
              {REDACT_PRESETS.map((preset) => (
                <Button
                  key={preset.id}
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void find(preset.pattern, preset.label.toLowerCase())}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
          </div>

          {hits.length > 0 && (
            <section aria-label="Matches" className="space-y-2">
              <h2 className="text-lg font-semibold">
                Matches ({chosen.size} of {hits.length} selected)
              </h2>
              <ul className="max-h-72 divide-y overflow-auto rounded-lg border">
                {hits.map((hit) => (
                  <li key={hit.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                    <input
                      id={hit.id}
                      type="checkbox"
                      className="size-4 accent-primary"
                      checked={chosen.has(hit.id)}
                      onChange={() =>
                        setChosen((prev) => {
                          const next = new Set(prev);
                          if (next.has(hit.id)) next.delete(hit.id);
                          else next.add(hit.id);
                          return next;
                        })
                      }
                    />
                    <label htmlFor={hit.id} className="flex-1">
                      <span className="font-mono">{hit.label}</span>
                      <span className="ml-2 text-muted-foreground">page {hit.pageNumber}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <Button
            type="button"
            size="lg"
            disabled={busy || chosen.size === 0}
            onClick={() => void handleDownload()}
          >
            <DownloadIcon aria-hidden="true" />
            {busy ? 'Working...' : 'Download redacted PDF'}
          </Button>
          <p className="text-xs text-muted-foreground">
            Pages with redactions are rebuilt as images, so the hidden text cannot be copied or recovered.
          </p>
        </div>
      )}

      <ToolMessages error={error} status={status} progress={progress} />
      <PrivacyLine />
    </div>
  );
}
