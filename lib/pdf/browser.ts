// Browser-only helpers: downloads, image decoding, and pdf.js rendering.
// pdf.js assets (worker, fonts, wasm decoders) are copied to public/pdf/pdfjs/ by scripts/copy-assets.ts,
// so they live under the /pdf/ route and never collide with other oriz.in folders.
import { baseName, parsePageRanges } from './pdf-utils';

export const PDFJS_BASE = '/pdf/pdfjs/';

export function downloadBytes(bytes: Uint8Array, fileName: string, mimeType: string): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  downloadBlob(new Blob([copy], { type: mimeType }), fileName);
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function downloadText(text: string, fileName: string, mimeType = 'text/plain;charset=utf-8'): void {
  downloadBlob(new Blob([text], { type: mimeType }), fileName);
}

export async function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number,
): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error(`Your browser could not encode ${mimeType}.`));
        }
      },
      mimeType,
      quality,
    );
  });
}

export interface NormalizedPdfImage {
  readonly bytes: Uint8Array;
  readonly format: 'jpeg' | 'png';
}

/** Converts a browser File (JPEG, PNG, WebP, GIF, BMP) into JPEG or PNG bytes for pdf-lib embedding. */
export async function normalizeImageForPdf(file: File): Promise<NormalizedPdfImage> {
  if (file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name)) {
    return { bytes: new Uint8Array(await file.arrayBuffer()), format: 'jpeg' };
  }
  if (file.type === 'image/png' || /\.png$/i.test(file.name)) {
    return { bytes: new Uint8Array(await file.arrayBuffer()), format: 'png' };
  }
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not open a 2D canvas in this browser.');
    ctx.drawImage(bitmap, 0, 0);
    const pngBlob = await canvasToBlob(canvas, 'image/png');
    return { bytes: new Uint8Array(await pngBlob.arrayBuffer()), format: 'png' };
  } finally {
    bitmap.close();
  }
}

export async function loadPdfJs() {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = `${PDFJS_BASE}pdf.worker.min.mjs`;
  return pdfjs;
}

/** Options for getDocument. pdf.js transfers (detaches) the buffer it gets, so callers pass a copy. */
export function pdfJsDocumentOptions(bytes: Uint8Array, password?: string) {
  return {
    data: bytes.slice(),
    standardFontDataUrl: `${PDFJS_BASE}standard_fonts/`,
    wasmUrl: `${PDFJS_BASE}wasm/`,
    useWorkerFetch: true,
    ...(password ? { password } : {}),
  };
}

export interface ThumbnailOptions {
  /** Render scale; 0.3 gives about 180 px wide thumbnails for A4. */
  readonly scale?: number;
  readonly maxPages?: number;
  readonly onPage?: (pageNumber: number, url: string) => void;
}

/** Renders page thumbnails as object URLs (caller revokes them). */
export async function renderPdfThumbnails(
  bytes: Uint8Array,
  options: ThumbnailOptions = {},
): Promise<string[]> {
  const pdfjs = await loadPdfJs();
  const loadingTask = pdfjs.getDocument(pdfJsDocumentOptions(bytes));
  const doc = await loadingTask.promise;
  const urls: string[] = [];
  try {
    const count = Math.min(doc.numPages, options.maxPages ?? 300);
    for (let pageNumber = 1; pageNumber <= count; pageNumber += 1) {
      const page = await doc.getPage(pageNumber);
      const viewport = page.getViewport({ scale: options.scale ?? 0.3 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not open a 2D canvas in this browser.');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      const blob = await canvasToBlob(canvas, 'image/jpeg', 0.7);
      const url = URL.createObjectURL(blob);
      urls.push(url);
      options.onPage?.(pageNumber, url);
      page.cleanup();
    }
    return urls;
  } finally {
    await loadingTask.destroy();
  }
}

export interface RenderedPdfPage {
  readonly pageNumber: number;
  readonly fileName: string;
  readonly width: number;
  readonly height: number;
  readonly blob: Blob;
  readonly bytes: Uint8Array;
}

export interface RenderPdfOptions {
  readonly format: 'png' | 'jpeg' | 'webp';
  readonly scale: number;
  readonly quality: number;
  readonly rangeText: string;
  readonly onProgress?: (current: number, total: number, pageNumber: number) => void;
}

export async function renderPdfPagesToImages(
  bytes: Uint8Array,
  sourceName: string,
  options: RenderPdfOptions,
): Promise<RenderedPdfPage[]> {
  const pdfjs = await loadPdfJs();
  const loadingTask = pdfjs.getDocument(pdfJsDocumentOptions(bytes));
  const doc = await loadingTask.promise;
  try {
    let pageNumbers: number[];
    if (options.rangeText.trim().length === 0) {
      pageNumbers = Array.from({ length: doc.numPages }, (_, index) => index + 1);
    } else {
      const parsed = parsePageRanges(options.rangeText, doc.numPages);
      if (!parsed.ok) throw new Error(parsed.error);
      pageNumbers = Array.from(new Set(parsed.groups.flat()));
    }
    const mimeType = `image/${options.format}`;
    const ext = options.format === 'jpeg' ? 'jpg' : options.format;
    const stem = baseName(sourceName);
    const results: RenderedPdfPage[] = [];
    for (let i = 0; i < pageNumbers.length; i += 1) {
      const pageNumber = pageNumbers[i];
      if (pageNumber === undefined) continue;
      options.onProgress?.(i + 1, pageNumbers.length, pageNumber);
      const page = await doc.getPage(pageNumber);
      const viewport = page.getViewport({ scale: options.scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not open a 2D canvas in this browser.');
      if (options.format === 'jpeg') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      const qualityArg = options.format === 'png' ? undefined : options.quality;
      const blob = await canvasToBlob(canvas, mimeType, qualityArg);
      results.push({
        pageNumber,
        fileName: `${stem}-page-${pageNumber}.${ext}`,
        width: canvas.width,
        height: canvas.height,
        blob,
        bytes: new Uint8Array(await blob.arrayBuffer()),
      });
      page.cleanup();
    }
    return results;
  } finally {
    await loadingTask.destroy();
  }
}

export interface RasterCompressOptions {
  readonly scale: number;
  readonly quality: number;
  readonly stripMetadata: boolean;
  readonly onProgress?: (current: number, total: number) => void;
}

/** Strong compression for scans: renders each page to JPEG and rebuilds the PDF at the original page size. */
export async function compressPdfRasterBytes(
  bytes: Uint8Array,
  options: RasterCompressOptions,
): Promise<Uint8Array> {
  const [pdfjs, { PDFDocument }] = await Promise.all([loadPdfJs(), import('@cantoo/pdf-lib')]);
  const loadingTask = pdfjs.getDocument(pdfJsDocumentOptions(bytes));
  const doc = await loadingTask.promise;
  try {
    const outPdf = await PDFDocument.create();
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
      options.onProgress?.(pageNumber, doc.numPages);
      const page = await doc.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const renderViewport = page.getViewport({ scale: options.scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.ceil(renderViewport.width));
      canvas.height = Math.max(1, Math.ceil(renderViewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not open a 2D canvas in this browser.');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport: renderViewport }).promise;
      const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', options.quality);
      const embedded = await outPdf.embedJpg(new Uint8Array(await jpegBlob.arrayBuffer()));
      const outPage = outPdf.addPage([baseViewport.width, baseViewport.height]);
      outPage.drawImage(embedded, { x: 0, y: 0, width: baseViewport.width, height: baseViewport.height });
      page.cleanup();
    }
    if (options.stripMetadata) {
      outPdf.setTitle('');
      outPdf.setAuthor('');
      outPdf.setSubject('');
      outPdf.setKeywords([]);
      outPdf.setProducer('');
      outPdf.setCreator('');
    }
    return outPdf.save({ useObjectStreams: true });
  } finally {
    await loadingTask.destroy();
  }
}
