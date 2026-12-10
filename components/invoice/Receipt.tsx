'use client';

import type { Ref } from 'react';
import {
  amountToWords,
  computeTotals,
  formatMoney,
  type InvoiceMeta,
  type LineItem,
  lineAmount,
  type Party,
} from '@/lib/invoice/invoice';
import { renderUpiQrSvg } from '@/lib/invoice/upi';

export interface ReceiptProps {
  readonly from: Party;
  readonly to: Party;
  readonly items: readonly LineItem[];
  readonly meta: InvoiceMeta;
  readonly ref?: Ref<HTMLElement>;
}

export function Receipt({ from, to, items, meta, ref }: ReceiptProps) {
  const t = computeTotals(items, meta);
  const cur = meta.currency;
  const money = (n: number) => formatMoney(n, cur);
  const isGst = meta.gstMode !== 'none';
  const showHsn = items.some((it) => (it.hsn ?? '').trim() !== '');
  const upi =
    cur === 'INR' && meta.upiId
      ? renderUpiQrSvg({
          upiId: meta.upiId,
          payeeName: from.name,
          amount: t.grandTotal,
          invoiceNumber: meta.number,
        })
      : null;

  return (
    <article
      ref={ref}
      aria-label="Invoice preview"
      className="invoice-sheet rounded-xl border border-t-4 border-t-primary bg-card p-6 text-sm text-card-foreground shadow-sm sm:p-8"
    >
      {/* Top header */}
      <div
        data-print-border
        className="flex flex-col justify-between gap-4 border-b-2 border-border pb-4 sm:flex-row sm:items-start"
      >
        <div className="space-y-1">
          {meta.logo && (
            // biome-ignore lint/performance/noImgElement: user-provided local data URL logo
            <img src={meta.logo} alt="" className="mb-2 max-h-14 max-w-44 object-contain" />
          )}
          <div className="text-lg font-bold tracking-tight text-foreground">
            {from.name || 'Your business'}
          </div>
          {from.address && (
            <div data-print-muted className="whitespace-pre-line text-xs text-muted-foreground">
              {from.address}
            </div>
          )}
          {from.gstin && (
            <div data-print-muted className="font-mono text-xs text-muted-foreground">
              GSTIN: {from.gstin}
            </div>
          )}
          {(from.email || from.phone) && (
            <div data-print-muted className="text-xs text-muted-foreground">
              {[from.email, from.phone].filter(Boolean).join(' · ')}
            </div>
          )}
        </div>

        <div className="sm:text-right">
          <h2 className="text-xl font-bold uppercase tracking-widest text-foreground">Invoice</h2>
          <dl className="mt-2 grid grid-cols-[auto_auto] gap-x-3 gap-y-1 text-xs sm:justify-end">
            <dt data-print-muted className="font-medium uppercase tracking-wider text-muted-foreground">
              No.
            </dt>
            <dd className="font-mono tabular-nums">{meta.number || '—'}</dd>
            <dt data-print-muted className="font-medium uppercase tracking-wider text-muted-foreground">
              Date
            </dt>
            <dd className="font-mono tabular-nums">{meta.date || '—'}</dd>
            {meta.dueDate && (
              <>
                <dt data-print-muted className="font-medium uppercase tracking-wider text-muted-foreground">
                  Due
                </dt>
                <dd className="font-mono tabular-nums">{meta.dueDate}</dd>
              </>
            )}
          </dl>
        </div>
      </div>

      {/* Bill to */}
      <div className="my-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <div
            data-print-muted
            className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
          >
            Bill to
          </div>
          <div className="font-semibold text-foreground">{to.name || '—'}</div>
          {to.address && <div className="whitespace-pre-line text-xs text-foreground">{to.address}</div>}
          {to.gstin && (
            <div data-print-muted className="font-mono text-xs text-muted-foreground">
              GSTIN: {to.gstin}
            </div>
          )}
          {(to.email || to.phone) && (
            <div data-print-muted className="text-xs text-muted-foreground">
              {[to.email, to.phone].filter(Boolean).join(' · ')}
            </div>
          )}
        </div>
      </div>

      {/* Line items table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr data-print-thead className="bg-primary text-primary-foreground">
              <th
                scope="col"
                className="px-2.5 py-2 text-left text-[11px] font-semibold uppercase tracking-wider"
              >
                Description
              </th>
              {showHsn && (
                <th
                  scope="col"
                  className="px-2.5 py-2 text-left text-[11px] font-semibold uppercase tracking-wider"
                >
                  HSN/SAC
                </th>
              )}
              <th
                scope="col"
                className="px-2.5 py-2 text-right text-[11px] font-semibold uppercase tracking-wider"
              >
                Qty
              </th>
              <th
                scope="col"
                className="px-2.5 py-2 text-right text-[11px] font-semibold uppercase tracking-wider"
              >
                Rate
              </th>
              {isGst && (
                <th
                  scope="col"
                  className="px-2.5 py-2 text-right text-[11px] font-semibold uppercase tracking-wider"
                >
                  Tax %
                </th>
              )}
              <th
                scope="col"
                className="px-2.5 py-2 text-right text-[11px] font-semibold uppercase tracking-wider"
              >
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr data-print-border className="border-b border-border">
                <td
                  colSpan={(isGst ? 5 : 4) + (showHsn ? 1 : 0)}
                  data-print-muted
                  className="px-2.5 py-3 text-left italic text-muted-foreground"
                >
                  Add a line item to begin.
                </td>
              </tr>
            )}
            {items.map((it) => (
              <tr key={it.id} data-print-border className="border-b border-border">
                <td
                  data-print-muted={it.description ? undefined : ''}
                  className={
                    it.description
                      ? 'px-2.5 py-2 text-left text-foreground'
                      : 'px-2.5 py-2 text-left italic text-muted-foreground'
                  }
                >
                  {it.description || 'Item'}
                </td>
                {showHsn && <td className="px-2.5 py-2 text-left font-mono text-xs">{it.hsn}</td>}
                <td className="px-2.5 py-2 text-right font-mono tabular-nums">{it.qty}</td>
                <td className="px-2.5 py-2 text-right font-mono tabular-nums">{money(it.rate)}</td>
                {isGst && <td className="px-2.5 py-2 text-right font-mono tabular-nums">{it.taxPct}%</td>}
                <td className="px-2.5 py-2 text-right font-mono font-medium tabular-nums">
                  {money(lineAmount(it))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Footer: notes & totals */}
      <div
        data-print-avoid-break
        className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]"
      >
        <div className="space-y-3 text-xs">
          {meta.notes && (
            <div data-print-border className="border-t border-dashed border-border pt-3">
              <div
                data-print-muted
                className="mb-1 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
              >
                Notes
              </div>
              <p className="whitespace-pre-line text-foreground">{meta.notes}</p>
            </div>
          )}
          {meta.terms && (
            <div data-print-border className="border-t border-dashed border-border pt-3">
              <div
                data-print-muted
                className="mb-1 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
              >
                Terms &amp; scope
              </div>
              <p className="whitespace-pre-line text-foreground">{meta.terms}</p>
            </div>
          )}
          {isGst && t.taxBreakup.length > 1 && (
            <div data-print-border className="border-t border-dashed border-border pt-3">
              <div
                data-print-muted
                className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
              >
                Tax summary
              </div>
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr data-print-border className="border-b border-border text-muted-foreground">
                    <th scope="col" data-print-muted className="py-1 text-left font-medium">
                      Rate
                    </th>
                    <th scope="col" data-print-muted className="py-1 text-right font-medium">
                      Taxable
                    </th>
                    <th scope="col" data-print-muted className="py-1 text-right font-medium">
                      Tax
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {t.taxBreakup.map((row) => (
                    <tr key={row.pct} data-print-border className="border-b border-border/60">
                      <td className="py-1 font-mono tabular-nums">{row.pct}%</td>
                      <td className="py-1 text-right font-mono tabular-nums">{money(row.taxable)}</td>
                      <td className="py-1 text-right font-mono tabular-nums">{money(row.tax)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="self-start">
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
            <dt data-print-muted className="text-muted-foreground">
              Subtotal
            </dt>
            <dd className="text-right font-mono tabular-nums">{money(t.subtotal)}</dd>
            {t.discount > 0 && (
              <>
                <dt data-print-muted className="text-muted-foreground">
                  Discount ({meta.discountPct}%)
                </dt>
                <dd className="text-right font-mono tabular-nums">&minus;{money(t.discount)}</dd>
              </>
            )}
            {meta.gstMode === 'intra' && (
              <>
                <dt data-print-muted className="text-muted-foreground">
                  CGST
                </dt>
                <dd className="text-right font-mono tabular-nums">{money(t.cgst)}</dd>
                <dt data-print-muted className="text-muted-foreground">
                  SGST
                </dt>
                <dd className="text-right font-mono tabular-nums">{money(t.sgst)}</dd>
              </>
            )}
            {meta.gstMode === 'inter' && (
              <>
                <dt data-print-muted className="text-muted-foreground">
                  IGST
                </dt>
                <dd className="text-right font-mono tabular-nums">{money(t.igst)}</dd>
              </>
            )}
            {t.shipping > 0 && (
              <>
                <dt data-print-muted className="text-muted-foreground">
                  Shipping
                </dt>
                <dd className="text-right font-mono tabular-nums">{money(t.shipping)}</dd>
              </>
            )}
          </dl>

          <div
            data-print-border
            className="mt-3 flex items-baseline justify-between gap-2 border-t-2 border-border pt-3"
          >
            <span className="text-xs font-bold uppercase tracking-wider text-foreground">Total {cur}</span>
            <span className="font-mono text-xl font-bold tabular-nums text-foreground">
              {money(t.grandTotal)}
            </span>
          </div>

          <p data-print-muted className="mt-2 text-xs italic text-muted-foreground">
            {amountToWords(t.grandTotal, cur)}
          </p>
          {upi && (
            <figure className="mt-4 flex items-center gap-3" data-testid="upi-qr">
              <span
                className="block size-24 shrink-0 bg-white p-1 [&>svg]:size-full"
                role="img"
                aria-label={`UPI payment QR code for ${money(t.grandTotal)} to ${meta.upiId}`}
                // biome-ignore lint/security/noDangerouslySetInnerHtml: SVG generated locally by uqr from validated input
                dangerouslySetInnerHTML={{ __html: upi.svg }}
              />
              <figcaption className="text-xs text-muted-foreground">
                Scan with any UPI app to pay
                <br />
                <span className="font-mono text-foreground">{meta.upiId}</span>
              </figcaption>
            </figure>
          )}
        </div>
      </div>

      <p
        data-print-muted
        className="mt-6 text-center text-[11px] uppercase tracking-[0.2em] text-muted-foreground"
      >
        Thank you for your business
      </p>
    </article>
  );
}
