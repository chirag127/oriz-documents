'use client';

import {
  DownloadIcon,
  ImageIcon,
  PlusIcon,
  PrinterIcon,
  RotateCcwIcon,
  Trash2Icon,
  UploadIcon,
  XIcon,
} from 'lucide-react';
import { type ChangeEvent, type DragEvent, useCallback, useMemo, useRef, useState } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import type { DraftLine } from '@/lib/invoice/draft';
import { detectGstMode, parseGstin, searchHsnSac } from '@/lib/invoice/gst';
import {
  blankItem,
  CURRENCIES,
  computeTotals,
  createInitialDoc,
  createSeedDoc,
  formatMoney,
  type GstMode,
  type InvoiceDoc,
  type InvoiceMeta,
  type LineItem,
  lineAmount,
  type Party,
  parseInvoiceJson,
  validateInvoiceDoc,
} from '@/lib/invoice/invoice';
import { usePersistentState } from '@/lib/invoice/usePersistentState';
import { downloadBlob } from '@/lib/pdf/browser';
import { AiDraft } from './AiDraft';
import { Receipt } from './Receipt';
import './invoice-print.css';

const STORAGE_KEY = 'oriz-invoice/v1';

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read image file.'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

function parseNumberInput(raw: string): number {
  if (raw.trim() === '') return 0;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

const GST_MODES: readonly { value: GstMode; label: string }[] = [
  { value: 'none', label: 'No tax' },
  { value: 'intra', label: 'CGST+SGST' },
  { value: 'inter', label: 'IGST' },
];

export function Studio() {
  const [doc, setDoc, loaded] = usePersistentState<InvoiceDoc>(STORAGE_KEY, createInitialDoc, {
    validate: validateInvoiceDoc,
    onEmpty: () => createSeedDoc(),
  });
  const [saved, setSaved] = useState(false);
  const [draggingLogo, setDraggingLogo] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [confirmingReset, setConfirmingReset] = useState(false);

  const receiptRef = useRef<HTMLElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const saveTimerRef = useRef<number | null>(null);

  const { from, to, items, meta } = doc;
  const totals = useMemo(() => computeTotals(items, meta), [items, meta]);

  const patch = useCallback(
    (fn: (d: InvoiceDoc) => InvoiceDoc) => {
      setDoc((d) => fn(structuredClone(d)));
      setStatusError('');
      setConfirmingReset(false);
      setSaved(true);
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => setSaved(false), 1200);
    },
    [setDoc],
  );

  const setMeta = <K extends keyof InvoiceMeta>(k: K, v: InvoiceMeta[K]) =>
    patch((d) => ({ ...d, meta: { ...d.meta, [k]: v } }));

  const setFrom = (k: keyof Party, v: string) => patch((d) => ({ ...d, from: { ...d.from, [k]: v } }));

  const setTo = (k: keyof Party, v: string) => patch((d) => ({ ...d, to: { ...d.to, [k]: v } }));

  const updateItem = <K extends keyof LineItem>(id: string, k: K, v: LineItem[K]) =>
    patch((d) => ({
      ...d,
      items: d.items.map((it) => (it.id === id ? { ...it, [k]: v } : it)),
    }));

  const addItem = () => patch((d) => ({ ...d, items: [...d.items, blankItem()] }));

  const removeItem = (id: string) =>
    patch((d) => ({
      ...d,
      items: d.items.length > 1 ? d.items.filter((it) => it.id !== id) : d.items,
    }));

  const applyLogoFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        setStatusError('Please select an image file (PNG, JPG, WebP, or SVG) for your logo.');
        return;
      }
      try {
        const url = await readFileAsDataUrl(file);
        patch((d) => ({ ...d, meta: { ...d.meta, logo: url } }));
      } catch {
        setStatusError('Could not read the selected image file.');
      }
    },
    [patch],
  );

  const handleLogoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    await applyLogoFile(file);
    e.target.value = '';
  };

  const handleLogoDragOver = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setDraggingLogo(true);
  };

  const handleLogoDragLeave = () => {
    setDraggingLogo(false);
  };

  const handleLogoDrop = async (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setDraggingLogo(false);
    const file = e.dataTransfer.files[0];
    await applyLogoFile(file);
  };

  const handleExportJson = () => {
    const safeName = (meta.number || 'invoice').replace(/[^a-zA-Z0-9._-]+/g, '-');
    downloadBlob(new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' }), `${safeName}.json`);
  };

  const handleImportJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = parseInvoiceJson(await file.text());
      if (parsed) {
        patch(() => parsed);
      } else {
        setStatusError('Not a valid invoice JSON file.');
      }
    } catch {
      setStatusError('Could not read that JSON file.');
    }
    e.target.value = '';
  };

  const handleConfirmReset = () => {
    patch(() => createSeedDoc());
  };

  const handleAddDraftLines = (lines: readonly DraftLine[]) => {
    patch((d) => {
      const kept = d.items.filter((item) => item.description.trim() !== '' || item.rate > 0);
      const added = lines.map((line) => ({
        ...blankItem(),
        description: line.description,
        qty: line.qty,
        rate: line.rate,
        hsn: line.hsn,
      }));
      return { ...d, items: [...kept, ...added] };
    });
  };

  const fromGst = parseGstin(from.gstin);
  const toGst = parseGstin(to.gstin);
  const suggestedMode = detectGstMode(from.gstin, to.gstin);

  const cur = meta.currency;
  const isGst = meta.gstMode !== 'none';

  return (
    <div className="invoice-studio grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-start">
      {/* ---------------- EDITOR ---------------- */}
      <Card className="no-print min-w-0">
        <CardHeader className="border-b">
          <CardTitle>
            <h2>Editor</h2>
          </CardTitle>
          <CardAction>
            {saved ? (
              <Badge variant="default">Saved</Badge>
            ) : loaded ? (
              <Badge variant="secondary">Autosaved</Badge>
            ) : null}
          </CardAction>
        </CardHeader>

        <CardContent className="space-y-6">
          {statusError && (
            <Alert variant="destructive">
              <AlertDescription>{statusError}</AlertDescription>
            </Alert>
          )}

          {/* Invoice metadata */}
          <section aria-labelledby="sec-invoice" className="space-y-4">
            <h3
              id="sec-invoice"
              className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Invoice
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="inv-no">Number</Label>
                <Input id="inv-no" value={meta.number} onChange={(e) => setMeta('number', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inv-date">Date</Label>
                <Input
                  id="inv-date"
                  type="date"
                  value={meta.date}
                  onChange={(e) => setMeta('date', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inv-due">Due date</Label>
                <Input
                  id="inv-due"
                  type="date"
                  value={meta.dueDate}
                  onChange={(e) => setMeta('dueDate', e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="inv-cur">Currency</Label>
                <NativeSelect
                  id="inv-cur"
                  className="w-full"
                  value={cur}
                  onChange={(e) => setMeta('currency', e.target.value)}
                >
                  {CURRENCIES.map((c) => (
                    <NativeSelectOption key={c.code} value={c.code}>
                      {c.code} ({c.symbol})
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>

              <fieldset className="space-y-1.5">
                <legend className="text-sm font-medium leading-none">Tax mode</legend>
                <div className="flex flex-wrap gap-1.5">
                  {GST_MODES.map((mode) => (
                    <Button
                      key={mode.value}
                      type="button"
                      size="sm"
                      variant={meta.gstMode === mode.value ? 'default' : 'outline'}
                      aria-pressed={meta.gstMode === mode.value}
                      onClick={() => setMeta('gstMode', mode.value)}
                    >
                      {mode.label}
                    </Button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Intra-state = CGST+SGST. Inter-state = IGST.</p>
                {suggestedMode && suggestedMode !== meta.gstMode && (
                  <p className="text-xs" role="status">
                    The GSTINs are {suggestedMode === 'intra' ? 'in the same state' : 'in different states'}.{' '}
                    <button
                      type="button"
                      className="font-medium underline"
                      onClick={() => setMeta('gstMode', suggestedMode)}
                    >
                      Use {suggestedMode === 'intra' ? 'CGST+SGST' : 'IGST'}
                    </button>
                  </p>
                )}
              </fieldset>
            </div>
          </section>

          <Separator />

          {/* Logo */}
          <section aria-labelledby="sec-logo" className="space-y-2.5">
            <h3
              id="sec-logo"
              className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Logo
            </h3>
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              onDragOver={handleLogoDragOver}
              onDragLeave={handleLogoDragLeave}
              onDrop={handleLogoDrop}
              className={`flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-4 text-center text-sm transition-colors focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${
                draggingLogo
                  ? 'border-primary bg-primary/5 text-foreground'
                  : 'border-input bg-muted/20 text-muted-foreground hover:bg-muted/40'
              }`}
            >
              {meta.logo ? (
                // biome-ignore lint/performance/noImgElement: local user data URL preview
                <img src={meta.logo} alt="Uploaded business logo" className="max-h-14 max-w-full" />
              ) : (
                <ImageIcon className="size-5 text-muted-foreground" aria-hidden="true" />
              )}
              <span>
                {meta.logo ? 'Click or drop to replace logo' : 'Click or drop an image for your logo'}
              </span>
            </button>
            <input
              ref={logoInputRef}
              id="logo-input"
              type="file"
              accept="image/*"
              aria-label="Upload business logo"
              className="sr-only"
              onChange={handleLogoChange}
            />
            {meta.logo && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setMeta('logo', '')}>
                <XIcon className="size-4" aria-hidden="true" />
                Remove logo
              </Button>
            )}
          </section>

          <Separator />

          {/* From */}
          <section aria-labelledby="sec-from" className="space-y-3">
            <h3
              id="sec-from"
              className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              From (your business)
            </h3>
            <div className="space-y-1.5">
              <Label htmlFor="f-name">Name</Label>
              <Input
                id="f-name"
                value={from.name}
                onChange={(e) => setFrom('name', e.target.value)}
                placeholder="Acme Consulting"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="f-gstin">GSTIN</Label>
                <Input
                  id="f-gstin"
                  value={from.gstin}
                  aria-invalid={from.gstin.trim() !== '' && !fromGst.valid}
                  aria-describedby="f-gstin-hint"
                  onChange={(e) => setFrom('gstin', e.target.value.toUpperCase())}
                />
                <p id="f-gstin-hint" className="text-xs text-muted-foreground">
                  {from.gstin.trim() === ''
                    ? 'Optional. 15 characters.'
                    : fromGst.valid
                      ? `Valid: ${fromGst.stateName}`
                      : fromGst.reason}
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="f-email">Email</Label>
                <Input
                  id="f-email"
                  type="email"
                  value={from.email}
                  onChange={(e) => setFrom('email', e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="f-phone">Phone</Label>
                <Input id="f-phone" value={from.phone} onChange={(e) => setFrom('phone', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="f-addr">Address</Label>
                <Textarea
                  id="f-addr"
                  rows={2}
                  value={from.address}
                  onChange={(e) => setFrom('address', e.target.value)}
                />
              </div>
            </div>
          </section>

          <Separator />

          {/* Bill to */}
          <section aria-labelledby="sec-to" className="space-y-3">
            <h3 id="sec-to" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Bill to (client)
            </h3>
            <div className="space-y-1.5">
              <Label htmlFor="t-name">Name</Label>
              <Input
                id="t-name"
                value={to.name}
                onChange={(e) => setTo('name', e.target.value)}
                placeholder="Client Pvt Ltd"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="t-gstin">GSTIN</Label>
                <Input
                  id="t-gstin"
                  value={to.gstin}
                  aria-invalid={to.gstin.trim() !== '' && !toGst.valid}
                  aria-describedby="t-gstin-hint"
                  onChange={(e) => setTo('gstin', e.target.value.toUpperCase())}
                />
                <p id="t-gstin-hint" className="text-xs text-muted-foreground">
                  {to.gstin.trim() === ''
                    ? 'Optional. 15 characters.'
                    : toGst.valid
                      ? `Valid: ${toGst.stateName}`
                      : toGst.reason}
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="t-email">Email</Label>
                <Input
                  id="t-email"
                  type="email"
                  value={to.email}
                  onChange={(e) => setTo('email', e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="t-phone">Phone</Label>
                <Input id="t-phone" value={to.phone} onChange={(e) => setTo('phone', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="t-addr">Address</Label>
                <Textarea
                  id="t-addr"
                  rows={2}
                  value={to.address}
                  onChange={(e) => setTo('address', e.target.value)}
                />
              </div>
            </div>
          </section>

          <Separator />

          {/* Line items */}
          <section aria-labelledby="sec-items" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3
                id="sec-items"
                className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Line items
              </h3>
              <Button type="button" size="sm" onClick={addItem}>
                <PlusIcon className="size-4" aria-hidden="true" />
                Add line
              </Button>
            </div>

            <div className="space-y-3">
              {items.map((it, index) => {
                const n = index + 1;
                return (
                  <div key={it.id} className="space-y-2.5 rounded-lg border bg-muted/20 p-3">
                    <div className="flex items-end gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        <Label htmlFor={`item-desc-${it.id}`}>Item {n} description</Label>
                        <Input
                          id={`item-desc-${it.id}`}
                          value={it.description}
                          onChange={(e) => updateItem(it.id, 'description', e.target.value)}
                          placeholder="Service or product"
                        />
                      </div>
                      <div className="w-32 space-y-1">
                        <Label htmlFor={`item-hsn-${it.id}`}>HSN/SAC</Label>
                        <Input
                          id={`item-hsn-${it.id}`}
                          list={`item-hsn-list-${it.id}`}
                          inputMode="numeric"
                          className="font-mono"
                          value={it.hsn ?? ''}
                          onChange={(e) => {
                            const code = e.target.value.replace(/\D/g, '').slice(0, 8);
                            const match = searchHsnSac(code, 1)[0];
                            patch((d) => ({
                              ...d,
                              items: d.items.map((row) =>
                                row.id === it.id
                                  ? {
                                      ...row,
                                      hsn: code,
                                      taxPct: match && match.code === code ? match.taxPct : row.taxPct,
                                    }
                                  : row,
                              ),
                            }));
                          }}
                        />
                        <datalist id={`item-hsn-list-${it.id}`}>
                          {searchHsnSac(it.hsn || it.description, 8).map((entry) => (
                            <option key={entry.code} value={entry.code}>
                              {`${entry.description} (${entry.taxPct}%)`}
                            </option>
                          ))}
                        </datalist>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove line ${n}`}
                        onClick={() => removeItem(it.id)}
                        disabled={items.length === 1}
                      >
                        <Trash2Icon className="size-4" aria-hidden="true" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <div className="space-y-1">
                        <Label htmlFor={`item-qty-${it.id}`} className="text-xs text-muted-foreground">
                          Qty
                        </Label>
                        <Input
                          id={`item-qty-${it.id}`}
                          type="number"
                          min="0"
                          step="any"
                          className="text-right font-mono tabular-nums"
                          value={it.qty}
                          onChange={(e) => updateItem(it.id, 'qty', parseNumberInput(e.target.value))}
                        />
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor={`item-rate-${it.id}`} className="text-xs text-muted-foreground">
                          Rate
                        </Label>
                        <Input
                          id={`item-rate-${it.id}`}
                          type="number"
                          min="0"
                          step="any"
                          className="text-right font-mono tabular-nums"
                          value={it.rate}
                          onChange={(e) => updateItem(it.id, 'rate', parseNumberInput(e.target.value))}
                        />
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor={`item-tax-${it.id}`} className="text-xs text-muted-foreground">
                          {isGst ? 'Tax %' : 'Tax (off)'}
                        </Label>
                        <Input
                          id={`item-tax-${it.id}`}
                          type="number"
                          min="0"
                          max="100"
                          step="any"
                          disabled={!isGst}
                          className="text-right font-mono tabular-nums"
                          value={it.taxPct}
                          onChange={(e) => updateItem(it.id, 'taxPct', parseNumberInput(e.target.value))}
                        />
                      </div>

                      <div className="space-y-1">
                        <span className="block text-xs font-medium text-muted-foreground">Amount</span>
                        <div className="flex h-9 items-center justify-end rounded-md border border-transparent bg-muted/50 px-2.5 font-mono text-sm font-semibold tabular-nums">
                          {formatMoney(lineAmount(it), cur)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <Separator />

          {/* Adjustments */}
          <section aria-labelledby="sec-adjustments" className="space-y-3">
            <h3
              id="sec-adjustments"
              className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Adjustments
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="disc">Discount %</Label>
                <Input
                  id="disc"
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  className="text-right font-mono tabular-nums"
                  value={meta.discountPct}
                  onChange={(e) => setMeta('discountPct', parseNumberInput(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ship">Shipping / other</Label>
                <Input
                  id="ship"
                  type="number"
                  min="0"
                  step="any"
                  className="text-right font-mono tabular-nums"
                  value={meta.shipping}
                  onChange={(e) => setMeta('shipping', parseNumberInput(e.target.value))}
                />
              </div>
            </div>
          </section>

          <Separator />

          {/* Notes & terms */}
          <section aria-labelledby="sec-notes" className="space-y-3">
            <h3
              id="sec-notes"
              className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Notes &amp; terms
            </h3>
            <div className="space-y-1.5">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                rows={2}
                value={meta.notes}
                onChange={(e) => setMeta('notes', e.target.value)}
                placeholder="Bank details or PO reference"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="upi-id">UPI ID for a payment QR (INR only)</Label>
              <Input
                id="upi-id"
                value={meta.upiId ?? ''}
                placeholder="yourname@okhdfcbank"
                onChange={(e) => setMeta('upiId', e.target.value.trim())}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="terms">Payment terms / scope</Label>
              <Textarea
                id="terms"
                rows={3}
                value={meta.terms}
                onChange={(e) => setMeta('terms', e.target.value)}
              />
            </div>
            <AiDraft
              context={`${items
                .map((i) => i.description)
                .filter(Boolean)
                .join(', ')} for ${to.name || 'a client'}`}
              onAddLines={handleAddDraftLines}
              onTerms={(text) => setMeta('terms', text)}
            />
          </section>
        </CardContent>
      </Card>

      {/* ---------------- PREVIEW ---------------- */}
      <section aria-label="Preview and export" className="invoice-preview-wrap space-y-4 lg:sticky lg:top-20">
        <div className="no-print flex flex-wrap items-center gap-2">
          <Button type="button" onClick={() => window.print()}>
            <PrinterIcon className="size-4" aria-hidden="true" />
            Print / Save PDF
          </Button>
          <Button type="button" variant="secondary" onClick={handleExportJson}>
            <DownloadIcon className="size-4" aria-hidden="true" />
            Export JSON
          </Button>
          <Button type="button" variant="outline" onClick={() => importInputRef.current?.click()}>
            <UploadIcon className="size-4" aria-hidden="true" />
            Import
          </Button>
          <input
            ref={importInputRef}
            id="import-json"
            type="file"
            accept="application/json,.json"
            aria-label="Import invoice JSON file"
            className="sr-only"
            onChange={handleImportJson}
          />
          {confirmingReset ? (
            <div className="inline-flex items-center gap-1.5">
              <Button type="button" variant="destructive" size="sm" onClick={handleConfirmReset}>
                Confirm clear
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmingReset(false)}>
                Cancel
              </Button>
            </div>
          ) : (
            <Button type="button" variant="ghost" onClick={() => setConfirmingReset(true)}>
              <RotateCcwIcon className="size-4" aria-hidden="true" />
              Reset
            </Button>
          )}
        </div>

        <Receipt ref={receiptRef} from={from} to={to} items={items} meta={meta} />

        <p className="no-print text-xs text-muted-foreground">
          Grand total:{' '}
          <strong className="font-mono text-foreground">{formatMoney(totals.grandTotal, cur)}</strong>.
          Autosaved to this browser only.
        </p>
      </section>
    </div>
  );
}
