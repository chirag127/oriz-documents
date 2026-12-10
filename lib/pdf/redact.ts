// PDF redaction: search text bounding boxes and burn opaque redactions into pages.
// In the browser, redacted pages are rasterized so the underlying text and pixels are destroyed
// permanently (not merely covered with a removable rectangle). Untouched pages stay vector.
import type { NormalizedBox } from './annotate-ops';

export interface RedactionRect {
  readonly id: string;
  readonly pageNumber: number;
  readonly box: NormalizedBox;
  readonly label?: string;
}

export interface RedactPdfOptions {
  /** 'raster' (default in browser) burns redactions into page pixels; 'overlay' draws solid rects (Node tests). */
  readonly mode?: 'raster' | 'overlay';
  /** Render scale for rasterized pages (2 = 144 DPI). */
  readonly scale?: number;
  /** Strip document metadata after redacting. Default true. */
  readonly stripMetadata?: boolean;
  readonly onProgress?: (current: number, total: number) => void;
}

export type RedactPresetId = 'email' | 'phone' | 'pan' | 'gstin' | 'aadhaar' | 'card';

export const REDACT_PRESETS: readonly {
  readonly id: RedactPresetId;
  readonly label: string;
  readonly pattern: RegExp;
}[] = [
  { id: 'email', label: 'Email addresses', pattern: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi },
  { id: 'phone', label: 'Phone numbers', pattern: /(?:\+?\d[\d\s-]{8,14}\d)/g },
  { id: 'pan', label: 'Indian PAN', pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/g },
  { id: 'gstin', label: 'Indian GSTIN', pattern: /\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/g },
  { id: 'aadhaar', label: 'Aadhaar (12 digits)', pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g },
  { id: 'card', label: 'Card numbers (16 digits)', pattern: /\b(?:\d{4}[\s-]?){3}\d{4}\b/g },
];

interface PdfJsTextRun {
  readonly str: string;
  readonly transform: readonly number[];
  readonly width: number;
  readonly height: number;
}

function isTextRun(item: unknown): item is PdfJsTextRun {
  return typeof item === 'object' && item !== null && 'str' in item && 'transform' in item;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Finds normalized 0..1 bounding boxes on every page whose text matches the given string or RegExp. */
export async function findTextRedactionRects(
  bytes: Uint8Array,
  query: string | RegExp,
): Promise<RedactionRect[]> {
  const regex =
    typeof query === 'string'
      ? query.trim().length === 0
        ? null
        : new RegExp(escapeRegExp(query.trim()), 'gi')
      : new RegExp(query.source, query.flags.includes('g') ? query.flags : `${query.flags}g`);
  if (!regex) return [];

  const isBrowser = typeof window !== 'undefined';
  const pdfjs = isBrowser
    ? await (await import('./browser')).loadPdfJs()
    : ((await import(
        /* webpackIgnore: true */ 'pdfjs-dist/legacy/build/pdf.mjs'
      )) as unknown as typeof import('pdfjs-dist'));

  const task = isBrowser
    ? pdfjs.getDocument((await import('./browser')).pdfJsDocumentOptions(bytes))
    : pdfjs.getDocument({
        data: bytes.slice(),
        verbosity: 0,
        useWorkerFetch: false,
        disableFontFace: true,
      });

  const hits: RedactionRect[] = [];
  let counter = 0;
  try {
    const doc = await task.promise;
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
      const page = await doc.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      for (const item of content.items) {
        if (!isTextRun(item) || item.str.length === 0) continue;
        regex.lastIndex = 0;
        let match = regex.exec(item.str);
        while (match !== null) {
          const matchText = match[0];
          if (matchText.length === 0) break;
          const tx = pdfjs.Util.transform(viewport.transform, Array.from(item.transform));
          const fontHeight = Math.hypot(tx[2] ?? 0, tx[3] ?? 0) || item.height || 12;
          const totalLen = Math.max(1, item.str.length);
          const startRatio = match.index / totalLen;
          const widthRatio = matchText.length / totalLen;
          const runWidth = Math.max(item.width, fontHeight * 0.5 * totalLen);
          const pad = 2;
          const xPx = (tx[4] ?? 0) + runWidth * startRatio - pad;
          const yPx = (tx[5] ?? 0) - fontHeight - pad;
          const wPx = runWidth * widthRatio + pad * 2;
          const hPx = fontHeight + pad * 2.5;

          const x = Math.max(0, Math.min(1, xPx / viewport.width));
          const y = Math.max(0, Math.min(1, yPx / viewport.height));
          const width = Math.max(0.01, Math.min(1 - x, wPx / viewport.width));
          const height = Math.max(0.01, Math.min(1 - y, hPx / viewport.height));

          counter += 1;
          hits.push({
            id: `hit-${pageNumber}-${counter}`,
            pageNumber,
            box: { x, y, width, height },
            label: matchText,
          });
          match = regex.exec(item.str);
        }
      }
      page.cleanup();
    }
    return hits;
  } finally {
    await task.destroy();
  }
}

/**
 * Applies redactions to a PDF.
 * - `mode: 'raster'` (browser default): renders every page with redactions onto a canvas, paints solid
 *   black over each box, and replaces that page with the rasterized PNG so removed text cannot be
 *   copied or recovered. Pages without redactions remain untouched vector pages.
 * - `mode: 'overlay'`: draws solid black rectangles via pdf-lib (used in headless Node unit tests).
 */
export async function redactPdfBytes(
  bytes: Uint8Array,
  redactions: readonly RedactionRect[],
  options: RedactPdfOptions = {},
): Promise<Uint8Array> {
  if (redactions.length === 0) {
    throw new Error('Add at least one redaction box or text match first.');
  }

  const byPage = new Map<number, RedactionRect[]>();
  for (const r of redactions) {
    const list = byPage.get(r.pageNumber) ?? [];
    list.push(r);
    byPage.set(r.pageNumber, list);
  }

  const mode = options.mode ?? (typeof window !== 'undefined' ? 'raster' : 'overlay');
  const stripMetadata = options.stripMetadata ?? true;
  const { PDFDocument, rgb } = await import('@cantoo/pdf-lib');

  if (mode === 'overlay') {
    const doc = await PDFDocument.load(bytes);
    const pages = doc.getPages();
    for (const [pageNumber, list] of byPage) {
      const page = pages[pageNumber - 1];
      if (!page) {
        throw new RangeError(`Page ${pageNumber} is outside 1..${pages.length}.`);
      }
      const { width, height } = page.getSize();
      for (const rect of list) {
        page.drawRectangle({
          x: rect.box.x * width,
          y: height - (rect.box.y + rect.box.height) * height,
          width: rect.box.width * width,
          height: rect.box.height * height,
          color: rgb(0, 0, 0),
        });
      }
    }
    if (stripMetadata) clearMetadata(doc);
    return doc.save({ useObjectStreams: true });
  }

  // Browser true redaction: rasterize redacted pages so text streams are permanently gone.
  const { canvasToBlob, loadPdfJs, pdfJsDocumentOptions } = await import('./browser');
  const [sourceDoc, pdfjs] = await Promise.all([PDFDocument.load(bytes), loadPdfJs()]);
  const outDoc = await PDFDocument.create();
  const loadingTask = pdfjs.getDocument(pdfJsDocumentOptions(bytes));
  const pdfJsDoc = await loadingTask.promise;
  const scale = options.scale ?? 2;

  try {
    const total = sourceDoc.getPageCount();
    for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
      options.onProgress?.(pageNumber, total);
      const list = byPage.get(pageNumber);
      if (!list || list.length === 0) {
        const [copied] = await outDoc.copyPages(sourceDoc, [pageNumber - 1]);
        if (copied) outDoc.addPage(copied);
        continue;
      }
      const jsPage = await pdfJsDoc.getPage(pageNumber);
      const baseVp = jsPage.getViewport({ scale: 1 });
      const renderVp = jsPage.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.ceil(renderVp.width));
      canvas.height = Math.max(1, Math.ceil(renderVp.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not open a 2D canvas in this browser.');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await jsPage.render({ canvas, canvasContext: ctx, viewport: renderVp }).promise;
      ctx.fillStyle = '#000000';
      for (const rect of list) {
        ctx.fillRect(
          rect.box.x * canvas.width,
          rect.box.y * canvas.height,
          rect.box.width * canvas.width,
          rect.box.height * canvas.height,
        );
      }
      const pngBlob = await canvasToBlob(canvas, 'image/png');
      const embedded = await outDoc.embedPng(new Uint8Array(await pngBlob.arrayBuffer()));
      const newPage = outDoc.addPage([baseVp.width, baseVp.height]);
      newPage.drawImage(embedded, { x: 0, y: 0, width: baseVp.width, height: baseVp.height });
      jsPage.cleanup();
    }

    if (stripMetadata) clearMetadata(outDoc);
    return outDoc.save({ useObjectStreams: true });
  } finally {
    await loadingTask.destroy();
  }
}

function clearMetadata(
  doc: Awaited<ReturnType<typeof import('@cantoo/pdf-lib')['PDFDocument']['create']>>,
): void {
  doc.setTitle('');
  doc.setAuthor('');
  doc.setSubject('');
  doc.setKeywords([]);
  doc.setProducer('');
  doc.setCreator('');
}
