// Pure invoice logic: currency, GST/tax, totals, number-to-words, and JSON validation.

export type GstMode = 'none' | 'intra' | 'inter';

export interface Currency {
  readonly code: string;
  readonly symbol: string;
  readonly locale: string;
}

export interface LineItem {
  id: string;
  description: string;
  qty: number;
  rate: number;
  taxPct: number; // per-line GST/tax rate %
  hsn?: string; // HSN (goods) or SAC (services) code
}

export interface Party {
  name: string;
  gstin: string;
  address: string;
  email: string;
  phone: string;
}

export interface InvoiceMeta {
  number: string;
  date: string; // ISO yyyy-mm-dd
  dueDate: string;
  currency: string; // ISO 4217
  notes: string;
  terms: string;
  logo: string; // data:image/* URL
  discountPct: number;
  shipping: number;
  gstMode: GstMode; // none | CGST+SGST | IGST
  upiId?: string; // payee UPI ID for the payment QR
}

export interface InvoiceDoc {
  from: Party;
  to: Party;
  items: LineItem[];
  meta: InvoiceMeta;
}

export interface TaxBreakupRow {
  pct: number;
  taxable: number;
  tax: number;
}

export interface Totals {
  subtotal: number;
  discount: number;
  taxable: number;
  taxTotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  shipping: number;
  grandTotal: number;
  taxBreakup: TaxBreakupRow[];
}

const DEFAULT_CURRENCY: Currency = { code: 'INR', symbol: '₹', locale: 'en-IN' };

export const CURRENCIES: readonly Currency[] = [
  DEFAULT_CURRENCY,
  { code: 'USD', symbol: '$', locale: 'en-US' },
  { code: 'EUR', symbol: '€', locale: 'de-DE' },
  { code: 'GBP', symbol: '£', locale: 'en-GB' },
  { code: 'AED', symbol: 'د.إ', locale: 'ar-AE' },
  { code: 'AUD', symbol: 'A$', locale: 'en-AU' },
  { code: 'CAD', symbol: 'C$', locale: 'en-CA' },
  { code: 'SGD', symbol: 'S$', locale: 'en-SG' },
  { code: 'JPY', symbol: '¥', locale: 'ja-JP' },
];

export const DEFAULT_TERMS = 'Payment due within 15 days. 1.5% monthly late fee on overdue balances.';

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function lineAmount(item: LineItem): number {
  const qty = Number.isFinite(item.qty) ? Math.max(0, item.qty) : 0;
  const rate = Number.isFinite(item.rate) ? Math.max(0, item.rate) : 0;
  return round2(qty * rate);
}

function clampPct(n: number): number {
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, 100);
}

/** Compute all invoice totals. Discount applied pre-tax on subtotal, pro-rated per line. */
export function computeTotals(items: readonly LineItem[], meta: InvoiceMeta): Totals {
  const subtotal = round2(items.reduce((s, it) => s + lineAmount(it), 0));
  const discountPct = clampPct(meta.discountPct);
  const discount = round2((subtotal * discountPct) / 100);
  const discountFactor = subtotal > 0 ? (subtotal - discount) / subtotal : 1;

  const breakupMap = new Map<number, { taxable: number; tax: number }>();
  let taxTotal = 0;
  let taxable = 0;
  for (const it of items) {
    const gross = lineAmount(it);
    const net = round2(gross * discountFactor);
    taxable += net;
    const pct = meta.gstMode === 'none' ? 0 : clampPct(it.taxPct);
    const tax = round2((net * pct) / 100);
    taxTotal += tax;
    const prev = breakupMap.get(pct) ?? { taxable: 0, tax: 0 };
    breakupMap.set(pct, { taxable: round2(prev.taxable + net), tax: round2(prev.tax + tax) });
  }
  taxable = round2(taxable);
  taxTotal = round2(taxTotal);

  const taxBreakup = [...breakupMap.entries()]
    .filter(([pct]) => pct > 0)
    .sort((a, b) => a[0] - b[0])
    .map(([pct, v]) => ({ pct, taxable: v.taxable, tax: v.tax }));

  let cgst = 0;
  let sgst = 0;
  let igst = 0;
  if (meta.gstMode === 'intra') {
    cgst = round2(taxTotal / 2);
    sgst = round2(taxTotal - cgst);
  } else if (meta.gstMode === 'inter') {
    igst = taxTotal;
  }

  const rawShipping = Number.isFinite(meta.shipping) ? meta.shipping : 0;
  const shipping = round2(Math.max(0, rawShipping));
  const grandTotal = round2(taxable + taxTotal + shipping);

  return { subtotal, discount, taxable, taxTotal, cgst, sgst, igst, shipping, grandTotal, taxBreakup };
}

export function currencyOf(code: string): Currency {
  return CURRENCIES.find((c) => c.code === code) ?? DEFAULT_CURRENCY;
}

export function formatMoney(n: number, code: string): string {
  const c = currencyOf(code);
  try {
    return new Intl.NumberFormat(c.locale, {
      style: 'currency',
      currency: c.code,
      minimumFractionDigits: c.code === 'JPY' ? 0 : 2,
    }).format(n);
  } catch {
    return `${c.symbol}${n.toFixed(2)}`;
  }
}

// ---- INR number-to-words (Indian numbering: lakh/crore) ----
const ONES: readonly string[] = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS: readonly string[] = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

function twoDigits(n: number): string {
  if (n < 20) return ONES[n] ?? '';
  const t = Math.floor(n / 10);
  const o = n % 10;
  const tensWord = TENS[t] ?? '';
  const onesWord = ONES[o] ?? '';
  return tensWord + (onesWord ? ` ${onesWord}` : '');
}

function threeDigits(n: number): string {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  let s = '';
  if (h) s += `${ONES[h] ?? ''} Hundred`;
  if (rest) s += (h ? ' ' : '') + twoDigits(rest);
  return s;
}

/** Indian-system words for an integer. */
export function intToIndianWords(num: number): string {
  if (num === 0) return 'Zero';
  let n = Math.floor(Math.abs(num));
  const parts: string[] = [];
  const crore = Math.floor(n / 10_000_000);
  n %= 10_000_000;
  const lakh = Math.floor(n / 100_000);
  n %= 100_000;
  const thousand = Math.floor(n / 1_000);
  n %= 1_000;
  const hundred = n;
  if (crore) parts.push(`${intToIndianWords(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (hundred) parts.push(threeDigits(hundred));
  return parts.join(' ').trim();
}

function intToWesternWords(num: number): string {
  if (num === 0) return 'Zero';
  let n = Math.floor(Math.abs(num));
  const scales: readonly string[] = ['', ' Thousand', ' Million', ' Billion', ' Trillion'];
  const groups: number[] = [];
  while (n > 0) {
    groups.push(n % 1000);
    n = Math.floor(n / 1000);
  }
  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const group = groups[i] ?? 0;
    if (group) parts.push(`${threeDigits(group)}${scales[i] ?? ''}`);
  }
  return parts.join(' ').trim();
}

/** "Rupees ... and Paise ... only" for INR; generic major/minor for others. */
export function amountToWords(amount: number, code: string): string {
  const c = currencyOf(code);
  const neg = amount < 0;
  const abs = Math.abs(amount);
  let major = Math.floor(abs);
  let minor = Math.round((abs - major) * 100);
  if (minor === 100) {
    major += 1;
    minor = 0;
  }
  const majorName = code === 'INR' ? 'Rupees' : c.code;
  const minorName = code === 'INR' ? 'Paise' : 'Cents';
  const words = code === 'INR' ? intToIndianWords(major) : intToWesternWords(major);
  let out = `${majorName} ${words}`;
  if (minor > 0) {
    out += ` and ${minorName} ${code === 'INR' ? twoDigits(minor) : intToWesternWords(minor)}`;
  }
  out += ' only';
  return (neg ? 'Minus ' : '') + out;
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 9);
}

export function blankItem(id?: string): LineItem {
  return { id: id ?? uid(), description: '', qty: 1, rate: 0, taxPct: 18, hsn: '' };
}

export function emptyParty(): Party {
  return { name: '', gstin: '', address: '', email: '', phone: '' };
}

export function todayIso(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function nextInvoiceNumber(prev?: string, now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const match = prev?.match(/(\d+)\s*$/);
  const seq = match?.[1] ? String(Number(match[1]) + 1).padStart(3, '0') : '001';
  return `INV-${y}${m}-${seq}`;
}

/** Deterministic initial invoice state safe for static SSR hydration. */
export function createInitialDoc(): InvoiceDoc {
  return {
    from: emptyParty(),
    to: emptyParty(),
    items: [blankItem('item-1')],
    meta: {
      number: 'INV-001',
      date: '',
      dueDate: '',
      currency: 'INR',
      notes: '',
      terms: DEFAULT_TERMS,
      logo: '',
      discountPct: 0,
      shipping: 0,
      gstMode: 'intra',
      upiId: '',
    },
  };
}

/** Fresh client-side invoice with current date and sequence number. */
export function createSeedDoc(prevNumber?: string, now = new Date()): InvoiceDoc {
  const doc = createInitialDoc();
  doc.items = [blankItem()];
  doc.meta.number = nextInvoiceNumber(prevNumber, now);
  doc.meta.date = todayIso(now);
  return doc;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function num(value: unknown, fallback = 0): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function sanitizeParty(raw: unknown): Party {
  if (!isRecord(raw)) return emptyParty();
  return {
    name: str(raw.name),
    gstin: str(raw.gstin),
    address: str(raw.address),
    email: str(raw.email),
    phone: str(raw.phone),
  };
}

function sanitizeGstMode(value: unknown): GstMode {
  if (value === 'none' || value === 'intra' || value === 'inter') return value;
  return 'intra';
}

function sanitizeLogo(value: unknown): string {
  if (typeof value !== 'string') return '';
  return /^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,/i.test(value) ? value : '';
}

function sanitizeLineItem(raw: unknown, index: number): LineItem | null {
  if (!isRecord(raw)) return null;
  const rawId = str(raw.id).trim();
  return {
    id: rawId || `item-${index + 1}`,
    description: str(raw.description),
    qty: Math.max(0, num(raw.qty, 1)),
    rate: Math.max(0, num(raw.rate, 0)),
    taxPct: clampPct(num(raw.taxPct, 18)),
    hsn: str(raw.hsn).slice(0, 12),
  };
}

/** Validate and normalize an imported or persisted invoice object. Returns null if invalid. */
export function validateInvoiceDoc(value: unknown): InvoiceDoc | null {
  if (!isRecord(value)) return null;
  if (!Array.isArray(value.items) || !isRecord(value.meta)) return null;

  const items: LineItem[] = [];
  for (let i = 0; i < value.items.length; i++) {
    const item = sanitizeLineItem(value.items[i], i);
    if (!item) return null;
    items.push(item);
  }

  const rawMeta = value.meta;
  const currencyCode = currencyOf(str(rawMeta.currency, 'INR')).code;

  return {
    from: sanitizeParty(value.from),
    to: sanitizeParty(value.to),
    items: items.length > 0 ? items : [blankItem('item-1')],
    meta: {
      number: str(rawMeta.number),
      date: str(rawMeta.date),
      dueDate: str(rawMeta.dueDate),
      currency: currencyCode,
      notes: str(rawMeta.notes),
      terms: str(rawMeta.terms),
      logo: sanitizeLogo(rawMeta.logo),
      discountPct: clampPct(num(rawMeta.discountPct, 0)),
      shipping: Math.max(0, num(rawMeta.shipping, 0)),
      gstMode: sanitizeGstMode(rawMeta.gstMode),
      upiId: str(rawMeta.upiId).slice(0, 80),
    },
  };
}

/** Parse and validate an invoice JSON string. Returns null on invalid JSON or schema. */
export function parseInvoiceJson(raw: string): InvoiceDoc | null {
  try {
    return validateInvoiceDoc(JSON.parse(raw));
  } catch {
    return null;
  }
}
