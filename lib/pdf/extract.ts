// Text and image extraction powered by pdf.js (Apache-2.0) and @cantoo/pdf-lib (MIT).
// extractPdfText runs in the browser and in Node (Vitest). extractPdfImages needs a browser canvas.
import { baseName, parsePageRanges } from './pdf-utils';

type PdfJs = typeof import('pdfjs-dist');

export interface ExtractProgressOptions {
  readonly rangeText?: string;
  readonly onProgress?: (current: number, total: number) => void;
}

export interface ExtractedPageText {
  readonly pageNumber: number;
  readonly text: string;
}

export interface ExtractedText {
  readonly pages: ExtractedPageText[];
  readonly fullText: string;
}

export interface ExtractedImage {
  readonly id: string;
  readonly pageNumber: number;
  readonly fileName: string;
  readonly width: number;
  readonly height: number;
  readonly mimeType: 'image/png' | 'image/jpeg';
  readonly bytes: Uint8Array;
  readonly blob: Blob;
}

const isBrowser = typeof window !== 'undefined';

/** Opens a pdf.js document. Browser: worker and assets from /pdf/pdfjs/. Node: legacy build, fake worker. */
async function openDocument(bytes: Uint8Array) {
  if (isBrowser) {
    const { loadPdfJs, pdfJsDocumentOptions } = await import('./browser');
    const pdfjs = await loadPdfJs();
    return { pdfjs, task: pdfjs.getDocument(pdfJsDocumentOptions(bytes)) };
  }
  // webpackIgnore keeps the Node-only legacy build out of the browser bundle.
  const pdfjs = (await import(
    /* webpackIgnore: true */ 'pdfjs-dist/legacy/build/pdf.mjs'
  )) as unknown as PdfJs;
  const task = pdfjs.getDocument({
    data: bytes.slice(),
    verbosity: 0,
    useWorkerFetch: false,
    disableFontFace: true,
  });
  return { pdfjs, task };
}

function resolvePageNumbers(rangeText: string | undefined, pageCount: number): number[] {
  if (!rangeText || rangeText.trim().length === 0) {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }
  const parsed = parsePageRanges(rangeText, pageCount);
  if (!parsed.ok) throw new Error(parsed.error);
  return Array.from(new Set(parsed.groups.flat()));
}

interface TextRun {
  readonly str: string;
  readonly hasEOL: boolean;
  readonly transform: readonly number[];
  readonly width: number;
  readonly height: number;
}

function isTextRun(item: unknown): item is TextRun {
  return typeof item === 'object' && item !== null && 'str' in item && 'transform' in item;
}

/**
 * Rebuilds readable lines from pdf.js text items. A new line starts on hasEOL or when the baseline moves.
 * A larger vertical gap (about two line heights) starts a new paragraph (blank line).
 */
export function textItemsToString(items: readonly unknown[]): string {
  const lines: string[] = [];
  let current = '';
  let lastY: number | null = null;
  let lastEnd: number | null = null;
  let lastHeight = 10;
  let lineOpen = false;

  const flush = () => {
    lines.push(current.replace(/\s+$/, ''));
    current = '';
    lineOpen = false;
    lastEnd = null;
  };

  for (const item of items) {
    if (!isTextRun(item)) continue;
    const x = item.transform[4] ?? 0;
    const y = item.transform[5] ?? 0;
    const height = item.height > 0 ? item.height : Math.abs(item.transform[3] ?? 0) || lastHeight;

    if (lastY !== null && item.str.length > 0) {
      const dy = Math.abs(y - lastY);
      const lineHeight = Math.max(height, lastHeight);
      if (lineOpen && dy > lineHeight * 0.5) flush();
      if (!lineOpen && dy > lineHeight * 1.8 && lines.length > 0 && lines[lines.length - 1] !== '') {
        lines.push('');
      }
    }

    if (item.str.length > 0) {
      if (
        lineOpen &&
        lastEnd !== null &&
        x - lastEnd > height * 0.15 &&
        !current.endsWith(' ') &&
        !item.str.startsWith(' ')
      ) {
        current += ' ';
      }
      current += item.str;
      lineOpen = true;
      lastY = y;
      lastEnd = x + item.width;
      lastHeight = height;
    }
    if (item.hasEOL) flush();
  }
  if (lineOpen) flush();

  return lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Extracts the text layer of each page. Scanned pages without a text layer return empty text. */
export async function extractPdfText(
  bytes: Uint8Array,
  options: ExtractProgressOptions = {},
): Promise<ExtractedText> {
  const { task } = await openDocument(bytes);
  try {
    const doc = await task.promise;
    const pageNumbers = resolvePageNumbers(options.rangeText, doc.numPages);
    const pages: ExtractedPageText[] = [];
    for (let i = 0; i < pageNumbers.length; i += 1) {
      const pageNumber = pageNumbers[i];
      if (pageNumber === undefined) continue;
      options.onProgress?.(i + 1, pageNumbers.length);
      const page = await doc.getPage(pageNumber);
      const content = await page.getTextContent();
      pages.push({ pageNumber, text: textItemsToString(content.items) });
      page.cleanup();
    }
    const fullText = pages
      .map((page) => page.text)
      .filter((text) => text.length > 0)
      .join('\n\n');
    return { pages, fullText };
  } finally {
    await task.destroy();
  }
}

// ---------- Images ----------

interface PdfJsImage {
  readonly width: number;
  readonly height: number;
  readonly kind?: number;
  readonly data?: Uint8Array | Uint8ClampedArray;
  readonly bitmap?: ImageBitmap;
  readonly ref?: string | null;
}

interface ObjectStore {
  has(id: string): boolean;
  get(id: string, callback?: (value: unknown) => void): unknown;
}

function isPdfJsImage(value: unknown): value is PdfJsImage {
  return (
    typeof value === 'object' &&
    value !== null &&
    'width' in value &&
    'height' in value &&
    typeof (value as { width: unknown }).width === 'number'
  );
}

/** Waits for a pdf.js image object. Gives up after 15 s so one broken image cannot block the run. */
function getObject(store: ObjectStore, id: string): Promise<unknown> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), 15_000);
    try {
      store.get(id, (value) => {
        clearTimeout(timer);
        resolve(value);
      });
    } catch {
      clearTimeout(timer);
      resolve(null);
    }
  });
}

/** Converts decoded pixel data (pdf.js ImageKind 1, 2 or 3) into RGBA. */
function toRgba(image: PdfJsImage): Uint8ClampedArray<ArrayBuffer> | null {
  const { width, height, data, kind } = image;
  if (!data) return null;
  const out = new Uint8ClampedArray(width * height * 4);
  if (kind === 3) {
    out.set(data.subarray(0, out.length));
    return out;
  }
  if (kind === 2) {
    for (let src = 0, dst = 0; dst < out.length; src += 3, dst += 4) {
      out[dst] = data[src] ?? 0;
      out[dst + 1] = data[src + 1] ?? 0;
      out[dst + 2] = data[src + 2] ?? 0;
      out[dst + 3] = 255;
    }
    return out;
  }
  if (kind === 1) {
    // 1 bit per pixel, rows padded to whole bytes. A set bit is white (pdf.js convention).
    const rowBytes = Math.ceil(width / 8);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const byte = data[y * rowBytes + (x >> 3)] ?? 0;
        const value = byte & (0x80 >> (x & 7)) ? 255 : 0;
        const dst = (y * width + x) * 4;
        out[dst] = value;
        out[dst + 1] = value;
        out[dst + 2] = value;
        out[dst + 3] = 255;
      }
    }
    return out;
  }
  return null;
}

async function imageToPng(image: PdfJsImage): Promise<Blob | null> {
  const { canvasToBlob } = await import('./browser');
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, image.width);
  canvas.height = Math.max(1, image.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not open a 2D canvas in this browser.');
  if (image.bitmap) {
    ctx.drawImage(image.bitmap, 0, 0);
  } else {
    const rgba = toRgba(image);
    if (!rgba) return null;
    ctx.putImageData(new ImageData(rgba, image.width, image.height), 0, 0);
  }
  return canvasToBlob(canvas, 'image/png');
}

type PdfLibModule = typeof import('@cantoo/pdf-lib');
type PdfLibDoc = Awaited<ReturnType<PdfLibModule['PDFDocument']['load']>>;

/**
 * Returns the original JPEG bytes for a pdf.js image ref ("12R" or "12R3") when the stream is a plain
 * DCTDecode JPEG without masks or CMYK, so the user gets the untouched photo instead of a re-encoded PNG.
 */
function originalJpeg(lib: PdfLibModule, doc: PdfLibDoc, ref: string | null | undefined): Uint8Array | null {
  if (!ref) return null;
  const match = /^(\d+)R(\d*)$/.exec(ref);
  if (!match) return null;
  try {
    const obj = doc.context.lookup(lib.PDFRef.of(Number(match[1]), match[2] ? Number(match[2]) : 0));
    if (!(obj instanceof lib.PDFRawStream)) return null;
    const dict = obj.dict;
    const filter = dict.lookup(lib.PDFName.of('Filter'));
    const filters =
      filter instanceof lib.PDFName
        ? [filter.asString()]
        : filter instanceof lib.PDFArray
          ? filter.asArray().map((entry) => (entry instanceof lib.PDFName ? entry.asString() : ''))
          : [];
    if (filters.length !== 1 || filters[0] !== '/DCTDecode') return null;
    if (dict.has(lib.PDFName.of('SMask')) || dict.has(lib.PDFName.of('Mask'))) return null;
    if (dict.has(lib.PDFName.of('Decode'))) return null;
    const colorSpace = dict.lookup(lib.PDFName.of('ColorSpace'));
    if (colorSpace instanceof lib.PDFName && colorSpace.asString() === '/DeviceCMYK') return null;
    return obj.contents.slice();
  } catch {
    return null;
  }
}

/**
 * Extracts embedded images in the browser. pdf.js decodes every image format (JPEG, JPX, JBIG2, Flate),
 * plain JPEGs are returned as their original bytes, the rest are encoded as PNG. Images used on several
 * pages are returned once (first page wins).
 */
export async function extractPdfImages(
  bytes: Uint8Array,
  sourceName: string,
  options: ExtractProgressOptions = {},
): Promise<ExtractedImage[]> {
  if (!isBrowser) throw new Error('Image extraction needs a browser.');
  const [{ pdfjs, task }, lib] = await Promise.all([openDocument(bytes), import('@cantoo/pdf-lib')]);
  let libDoc: PdfLibDoc | null = null;
  try {
    libDoc = await lib.PDFDocument.load(bytes, { updateMetadata: false });
  } catch {
    libDoc = null;
  }
  const stem = baseName(sourceName);
  const results: ExtractedImage[] = [];
  const seen = new Set<string>();
  try {
    const doc = await task.promise;
    const pageNumbers = resolvePageNumbers(options.rangeText, doc.numPages);
    for (let i = 0; i < pageNumbers.length; i += 1) {
      const pageNumber = pageNumbers[i];
      if (pageNumber === undefined) continue;
      options.onProgress?.(i + 1, pageNumbers.length);
      const page = await doc.getPage(pageNumber);
      const ops = await page.getOperatorList();
      let indexOnPage = 0;
      for (let op = 0; op < ops.fnArray.length; op += 1) {
        const fn = ops.fnArray[op];
        const args: unknown[] = ops.argsArray[op] ?? [];
        let image: unknown = null;
        let key: string;
        if (fn === pdfjs.OPS.paintImageXObject || fn === pdfjs.OPS.paintImageXObjectRepeat) {
          const name = args[0];
          if (typeof name !== 'string') continue;
          const store = (name.startsWith('g_') ? page.commonObjs : page.objs) as unknown as ObjectStore;
          image = await getObject(store, name);
          key = isPdfJsImage(image) && image.ref ? `ref:${image.ref}` : `name:${name}`;
        } else if (fn === pdfjs.OPS.paintInlineImageXObject) {
          image = args[0];
          key = `inline:${pageNumber}:${op}`;
        } else {
          continue;
        }
        if (!isPdfJsImage(image) || image.width < 1 || image.height < 1 || seen.has(key)) continue;
        seen.add(key);
        indexOnPage += 1;
        const jpeg = libDoc ? originalJpeg(lib, libDoc, image.ref) : null;
        let blob: Blob | null;
        let outBytes: Uint8Array;
        let mimeType: ExtractedImage['mimeType'];
        if (jpeg) {
          mimeType = 'image/jpeg';
          outBytes = jpeg;
          const copy = new Uint8Array(jpeg.byteLength);
          copy.set(jpeg);
          blob = new Blob([copy], { type: mimeType });
        } else {
          mimeType = 'image/png';
          blob = await imageToPng(image);
          if (!blob) continue;
          outBytes = new Uint8Array(await blob.arrayBuffer());
        }
        const ext = mimeType === 'image/jpeg' ? 'jpg' : 'png';
        results.push({
          id: `${pageNumber}-${indexOnPage}-${key}`,
          pageNumber,
          fileName: `${stem}-page-${pageNumber}-image-${indexOnPage}.${ext}`,
          width: image.width,
          height: image.height,
          mimeType,
          bytes: outBytes,
          blob,
        });
      }
      page.cleanup();
    }
    return results;
  } finally {
    await task.destroy();
  }
}
