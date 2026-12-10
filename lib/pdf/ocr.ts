// Scanned PDF OCR (Tesseract.js, self-hosted assets with zero CDN) plus deterministic field
// extraction (PAN, GSTIN, IFSC, dates, amounts, emails, phones, invoice numbers, UPI IDs).
import { parseGstin } from '../invoice/gst';
import { parsePageRanges } from './pdf-utils';

export const TESSERACT_BASE = '/pdf/tesseract/';
/** Approximate one-time browser download size of Tesseract core + English traineddata. */
export const TESSERACT_ASSET_MB = 6.9;

export type ExtractedFieldKind =
  | 'gstin'
  | 'pan'
  | 'ifsc'
  | 'date'
  | 'amount'
  | 'email'
  | 'phone'
  | 'invoice-no'
  | 'upi'
  | 'pincode';

export interface ExtractedField {
  readonly kind: ExtractedFieldKind;
  readonly label: string;
  readonly value: string;
  readonly note?: string;
}

const AMOUNT_RE = /(?:₹|Rs\.?|INR|USD|\$|EUR|€)\s?\d{1,3}(?:,\d{2,3})*(?:\.\d{1,2})?/gi;
const DATE_RE =
  /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{2,4})\b/gi;
const GSTIN_RE = /\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/g;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/g;
const IFSC_RE = /\b[A-Z]{4}0[A-Z0-9]{6}\b/g;
const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_RE = /(?:\+91[\s-]?|\b0)?[6-9]\d{4}[\s-]?\d{5}\b/g;
// The reference must contain a digit, so words like "Invoice" or "billing" are not matched.
const INVOICE_NO_RE = /\b(?:INV|BILL|PO|QTN|REC)[-\s/#]*(?=[A-Z0-9/-]*\d)[A-Z0-9][A-Z0-9/-]{2,20}\b/gi;
const UPI_RE =
  /\b[a-z0-9._-]{2,64}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|fbl|icici|hdfcbank|sbi)\b/gi;
const PIN_RE = /\b[1-9]\d{5}\b/g;

function pushUnique(
  out: ExtractedField[],
  seen: Set<string>,
  kind: ExtractedFieldKind,
  label: string,
  value: string,
  note?: string,
): void {
  const clean = value.trim();
  const key = `${kind}:${clean.toUpperCase()}`;
  if (!clean || seen.has(key)) return;
  seen.add(key);
  out.push(note ? { kind, label, value: clean, note } : { kind, label, value: clean });
}

/** Deterministic regex extraction of structured document fields from OCR or PDF text. */
export function extractDocumentFields(text: string): ExtractedField[] {
  const out: ExtractedField[] = [];
  const seen = new Set<string>();
  const gstinMatches = text.match(GSTIN_RE) ?? [];
  const gstinPanSet = new Set<string>();

  for (const raw of gstinMatches) {
    const info = parseGstin(raw);
    if (info.pan) gstinPanSet.add(info.pan);
    const note = info.valid
      ? `${info.stateName ?? 'Valid state'} (checksum OK)`
      : info.stateName
        ? `${info.stateName} (check digit mismatch)`
        : 'Format matched';
    pushUnique(out, seen, 'gstin', 'GSTIN', raw, note);
  }

  for (const raw of text.match(PAN_RE) ?? []) {
    if (gstinPanSet.has(raw)) continue;
    pushUnique(out, seen, 'pan', 'PAN', raw);
  }

  for (const raw of text.match(IFSC_RE) ?? []) {
    pushUnique(out, seen, 'ifsc', 'IFSC code', raw);
  }

  for (const raw of text.match(INVOICE_NO_RE) ?? []) {
    pushUnique(out, seen, 'invoice-no', 'Invoice / Ref no.', raw);
  }

  for (const raw of text.match(DATE_RE) ?? []) {
    pushUnique(out, seen, 'date', 'Date', raw);
  }

  for (const raw of text.match(AMOUNT_RE) ?? []) {
    pushUnique(out, seen, 'amount', 'Amount', raw);
  }

  for (const raw of text.match(EMAIL_RE) ?? []) {
    pushUnique(out, seen, 'email', 'Email', raw);
  }

  for (const raw of text.match(UPI_RE) ?? []) {
    pushUnique(out, seen, 'upi', 'UPI ID', raw);
  }

  for (const raw of text.match(PHONE_RE) ?? []) {
    pushUnique(out, seen, 'phone', 'Phone', raw);
  }

  // Only surface pincodes when near an address cue so random 6-digit numbers are skipped.
  const pinContext =
    /(?:pin|pincode|postal|india|karnataka|maharashtra|delhi|tamil|telangana|gujarat|bengaluru|mumbai|pune|chennai|hyderabad|kolkata|odisha|bhubaneswar)[^\n]{0,40}/gi;
  for (const snippet of text.match(pinContext) ?? []) {
    for (const raw of snippet.match(PIN_RE) ?? []) {
      pushUnique(out, seen, 'pincode', 'PIN code', raw);
    }
  }

  return out;
}

export interface OcrPageResult {
  readonly pageNumber: number;
  readonly text: string;
  readonly confidence: number;
}

export interface OcrRunOptions {
  readonly rangeText?: string;
  /** Render scale before OCR (2 = 144 DPI). */
  readonly scale?: number;
  readonly onProgress?: (info: { page: number; total: number; stage: string; percent: number }) => void;
}

/**
 * Runs Tesseract.js OCR on selected PDF pages in the browser using self-hosted assets under
 * `/pdf/tesseract/` (zero CDN requests). Call only after an explicit user click.
 */
export async function ocrPdfPages(bytes: Uint8Array, options: OcrRunOptions = {}): Promise<OcrPageResult[]> {
  if (typeof window === 'undefined') {
    throw new Error('Browser OCR requires a browser environment.');
  }
  const [{ loadPdfJs, pdfJsDocumentOptions }, tesseract] = await Promise.all([
    import('./browser'),
    import('tesseract.js'),
  ]);

  const pdfjs = await loadPdfJs();
  const loadingTask = pdfjs.getDocument(pdfJsDocumentOptions(bytes));
  const doc = await loadingTask.promise;

  let pageNumbers: number[];
  if (!options.rangeText || options.rangeText.trim().length === 0) {
    pageNumbers = Array.from({ length: doc.numPages }, (_, i) => i + 1);
  } else {
    const parsed = parsePageRanges(options.rangeText, doc.numPages);
    if (!parsed.ok) {
      await loadingTask.destroy();
      throw new Error(parsed.error);
    }
    pageNumbers = Array.from(new Set(parsed.groups.flat()));
  }

  const origin = window.location.origin;
  let activePage = 1;
  const worker = await tesseract.createWorker('eng', 1, {
    workerPath: `${origin}${TESSERACT_BASE}worker.min.js`,
    corePath: `${origin}${TESSERACT_BASE}core`,
    langPath: `${origin}${TESSERACT_BASE}lang`,
    workerBlobURL: false,
    logger: (m: { status?: string; progress?: number }) => {
      const p = typeof m.progress === 'number' ? Math.round(m.progress * 100) : 0;
      options.onProgress?.({
        page: activePage,
        total: pageNumbers.length,
        stage: m.status ?? 'Running OCR',
        percent: Math.round(((activePage - 1 + (m.progress ?? 0)) / pageNumbers.length) * 100),
      });
      void p;
    },
  });

  const scale = options.scale ?? 2;
  const results: OcrPageResult[] = [];
  try {
    for (let i = 0; i < pageNumbers.length; i += 1) {
      const pageNumber = pageNumbers[i];
      if (pageNumber === undefined) continue;
      activePage = i + 1;
      options.onProgress?.({
        page: activePage,
        total: pageNumbers.length,
        stage: `Rendering page ${pageNumber}`,
        percent: Math.round((i / pageNumbers.length) * 100),
      });
      const page = await doc.getPage(pageNumber);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not open a 2D canvas in this browser.');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      const out = await worker.recognize(canvas);
      results.push({
        pageNumber,
        text: out.data.text.trim(),
        confidence: Math.round(out.data.confidence ?? 0),
      });
      page.cleanup();
    }
    return results;
  } finally {
    await worker.terminate();
    await loadingTask.destroy();
  }
}

/** Converts extracted fields into CSV text for spreadsheet import. */
export function fieldsToCsv(fields: readonly ExtractedField[]): string {
  const esc = (s: string) => `"${s.replaceAll('"', '""')}"`;
  const rows = ['Field,Value,Note'];
  for (const f of fields) {
    rows.push([esc(f.label), esc(f.value), esc(f.note ?? '')].join(','));
  }
  return rows.join('\n');
}
