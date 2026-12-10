'use client';

import { DownloadIcon, EyeIcon, EyeOffIcon } from 'lucide-react';
import Link from 'next/link';
import { useId, useState } from 'react';
import { PdfWorkspace } from '@/components/pdf/PdfWorkspace';
import { PrivacyLine, ToolMessages } from '@/components/pdf/shared';
import { usePdfWorkspace } from '@/components/pdf/workspace';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { downloadBytes } from '@/lib/pdf/browser';
import { baseName, describeFileError } from '@/lib/pdf/pdf-utils';
import { decryptPdfBytes } from '@/lib/pdf/qpdf';

export default function DecryptTool() {
  const passwordId = useId();
  const ws = usePdfWorkspace();
  const file = ws.activeFile;
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [replaced, setReplaced] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const [trackedId, setTrackedId] = useState(ws.activeFileId);
  if (trackedId !== ws.activeFileId) {
    setTrackedId(ws.activeFileId);
    setPassword('');
    setResult(null);
    setReplaced(false);
    setError(null);
    setStatus(null);
  }

  // Encrypted files keep their bytes in the workspace even though their pages could not be counted.
  const ready = file !== null && file.bytes.byteLength > 0;

  async function handleUnlock() {
    if (!file || !ready) return;
    setBusy(true);
    setError(null);
    setResult(null);
    setReplaced(false);
    setStatus('Loading the security engine and unlocking your PDF...');
    try {
      const out = await decryptPdfBytes(file.bytes, password);
      setResult(out);
      setStatus('Unlocked. Download the copy, or replace the file in the workspace.');
    } catch (err) {
      setError(err instanceof Error ? err.message : describeFileError(err, file.name));
      setStatus(null);
    } finally {
      setBusy(false);
    }
  }

  async function handleReplace() {
    if (!file || !result) return;
    await ws.replaceFile(file.id, result, `${baseName(file.name)}-unlocked.pdf`);
    setResult(null);
    setPassword('');
    setReplaced(true);
    setStatus('The workspace now has the unlocked file.');
  }

  return (
    <div className="space-y-6">
      <PdfWorkspace disabled={busy} />

      {file && ready && (
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            void handleUnlock();
          }}
        >
          <p className="text-sm text-muted-foreground sm:col-span-2">
            Unlocking <span className="font-medium text-foreground">{file.name}</span>
            {file.encrypted ? ' (password protected)' : ''}
          </p>
          <div className="grid gap-2">
            <Label htmlFor={passwordId}>Password</Label>
            <Input
              id={passwordId}
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              The open password or the owner password. Leave empty if the PDF opens without one.
            </p>
          </div>
          <div className="sm:self-start sm:pt-6">
            <Button type="button" variant="outline" onClick={() => setShow((value) => !value)}>
              {show ? <EyeOffIcon aria-hidden="true" /> : <EyeIcon aria-hidden="true" />}
              {show ? 'Hide password' : 'Show password'}
            </Button>
          </div>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button type="submit" size="lg" disabled={busy}>
              {busy ? 'Unlocking...' : 'Unlock PDF'}
            </Button>
            {result && (
              <>
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  onClick={() =>
                    downloadBytes(result, `${baseName(file.name)}-unlocked.pdf`, 'application/pdf')
                  }
                >
                  <DownloadIcon aria-hidden="true" />
                  Download unlocked PDF
                </Button>
                <Button type="button" size="lg" variant="outline" onClick={() => void handleReplace()}>
                  Replace unlocked in workspace
                </Button>
              </>
            )}
          </div>
          {replaced && (
            <p className="text-sm sm:col-span-2">
              Continue with{' '}
              <Link className="underline" href="/pdf/merge/">
                Merge
              </Link>
              ,{' '}
              <Link className="underline" href="/pdf/split/">
                Split
              </Link>
              ,{' '}
              <Link className="underline" href="/pdf/rotate/">
                Rotate
              </Link>{' '}
              or{' '}
              <Link className="underline" href="/pdf/">
                another PDF tool
              </Link>
              .
            </p>
          )}
        </form>
      )}

      <ToolMessages error={error} status={status} />
      <PrivacyLine />
    </div>
  );
}
