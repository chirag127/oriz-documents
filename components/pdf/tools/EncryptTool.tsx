'use client';

import { DownloadIcon, EyeIcon, EyeOffIcon, TriangleAlertIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { PdfWorkspace } from '@/components/pdf/PdfWorkspace';
import { PrivacyLine, ToolMessages } from '@/components/pdf/shared';
import { usePdfWorkspace } from '@/components/pdf/workspace';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { downloadBytes } from '@/lib/pdf/browser';
import { baseName, describeFileError, formatBytes } from '@/lib/pdf/pdf-utils';
import { encryptPdfBytes } from '@/lib/pdf/qpdf';

export default function EncryptTool() {
  const userId = useId();
  const confirmId = useId();
  const ownerId = useId();
  const printId = useId();
  const copyId = useId();
  const editId = useId();
  const ws = usePdfWorkspace();
  const file = ws.activeFile;
  const [userPassword, setUserPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [show, setShow] = useState(false);
  const [allowPrint, setAllowPrint] = useState(true);
  const [allowExtract, setAllowExtract] = useState(true);
  const [allowModify, setAllowModify] = useState(false);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const [trackedId, setTrackedId] = useState(ws.activeFileId);
  if (trackedId !== ws.activeFileId) {
    setTrackedId(ws.activeFileId);
    setResult(null);
    setError(null);
    setStatus(null);
  }

  const ready = file !== null && file.pageCount !== null && file.error === undefined;
  const mismatch = confirmPassword.length > 0 && confirmPassword !== userPassword;
  const canProtect = ready && userPassword.length > 0 && confirmPassword === userPassword && !busy;

  async function handleProtect() {
    if (!file || !canProtect) return;
    setBusy(true);
    setError(null);
    setResult(null);
    setStatus('Loading the encryption engine and protecting your PDF...');
    try {
      const out = await encryptPdfBytes(file.bytes, {
        userPassword,
        ownerPassword,
        allowPrint,
        allowModify,
        allowExtract,
      });
      setResult(out);
      setStatus(`Protected with AES-256 (${formatBytes(out.byteLength)}). Download it below.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : describeFileError(err, file.name));
      setStatus(null);
    } finally {
      setBusy(false);
    }
  }

  const passwordType = show ? 'text' : 'password';
  const permissions = [
    { id: printId, label: 'Allow printing', checked: allowPrint, set: setAllowPrint },
    { id: copyId, label: 'Allow copying text and images', checked: allowExtract, set: setAllowExtract },
    { id: editId, label: 'Allow editing', checked: allowModify, set: setAllowModify },
  ];

  return (
    <div className="space-y-6">
      <PdfWorkspace disabled={busy} />

      {file?.encrypted && (
        <p className="text-sm text-muted-foreground">
          This PDF is already password protected. Unlock it first with the Unlock PDF tool.
        </p>
      )}

      {file && ready && (
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            void handleProtect();
          }}
        >
          <Alert className="sm:col-span-2">
            <TriangleAlertIcon aria-hidden="true" />
            <AlertTitle>Keep your password safe</AlertTitle>
            <AlertDescription>
              Nothing is uploaded or stored, so a lost password cannot be recovered by anyone.
            </AlertDescription>
          </Alert>
          <div className="grid gap-2">
            <Label htmlFor={userId}>Password to open the PDF</Label>
            <Input
              id={userId}
              type={passwordType}
              autoComplete="new-password"
              value={userPassword}
              onChange={(event) => setUserPassword(event.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={confirmId}>Confirm password</Label>
            <Input
              id={confirmId}
              type={passwordType}
              autoComplete="new-password"
              value={confirmPassword}
              aria-invalid={mismatch}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
            {mismatch && <p className="text-sm text-destructive">The passwords do not match.</p>}
          </div>
          <div className="grid gap-2">
            <Label htmlFor={ownerId}>Owner password (optional)</Label>
            <Input
              id={ownerId}
              type={passwordType}
              autoComplete="new-password"
              value={ownerPassword}
              onChange={(event) => setOwnerPassword(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Controls the permissions. If empty, the open password is used.
            </p>
          </div>
          <div className="sm:self-start sm:pt-6">
            <Button type="button" variant="outline" onClick={() => setShow((value) => !value)}>
              {show ? <EyeOffIcon aria-hidden="true" /> : <EyeIcon aria-hidden="true" />}
              {show ? 'Hide passwords' : 'Show passwords'}
            </Button>
          </div>
          <fieldset className="grid gap-3 sm:col-span-2">
            <legend className="mb-2 text-sm font-medium">Permissions</legend>
            {permissions.map((permission) => (
              <div key={permission.id} className="flex items-center gap-2">
                <input
                  id={permission.id}
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={permission.checked}
                  onChange={(event) => permission.set(event.target.checked)}
                />
                <Label htmlFor={permission.id}>{permission.label}</Label>
              </div>
            ))}
          </fieldset>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button type="submit" size="lg" disabled={!canProtect}>
              {busy ? 'Protecting...' : 'Protect PDF'}
            </Button>
            {result && (
              <Button
                type="button"
                size="lg"
                variant="outline"
                onClick={() =>
                  downloadBytes(result, `${baseName(file.name)}-protected.pdf`, 'application/pdf')
                }
              >
                <DownloadIcon aria-hidden="true" />
                Download protected PDF
              </Button>
            )}
          </div>
        </form>
      )}

      <ToolMessages error={error} status={status} />
      <PrivacyLine />
    </div>
  );
}
