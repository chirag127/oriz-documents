// Isomorphic PDF signing, page numbering, and text watermarking powered by @cantoo/pdf-lib (MIT).
// pdf-lib is loaded dynamically only when a function runs so initial page JS stays small.
import { parsePageRanges } from './pdf-utils';

async function loadPdfLib() {
  return import('@cantoo/pdf-lib');
}

/** Normalized rectangle with top-left origin in 0..1 page coordinates. */
export interface NormalizedBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface SignPdfOptions {
  /** 1-based page numbers to sign. Defaults to [1]. */
  readonly pages: readonly number[];
  /** Signature image as PNG bytes (drawn canvas or uploaded PNG). */
  readonly imageBytes?: Uint8Array;
  /** Typed signature text used when no image is supplied. */
  readonly typedText?: string;
  /** Placement box in 0..1 normalized coordinates (top-left origin). */
  readonly box: NormalizedBox;
  /** Optional caption line printed directly below the signature (e.g. signer name and date). */
  readonly caption?: string;
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function resolvePages(rangeText: string | undefined, pageCount: number): number[] {
  if (!rangeText || rangeText.trim().length === 0) {
    return Array.from({ length: pageCount }, (_, i) => i + 1);
  }
  const parsed = parsePageRanges(rangeText, pageCount);
  if (!parsed.ok) throw new Error(parsed.error);
  return Array.from(new Set(parsed.groups.flat())).sort((a, b) => a - b);
}

/** Parses a #RRGGBB hex color into 0..1 RGB components. Falls back to neutral dark grey. */
export function parseHexRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return { r: 0.2, g: 0.2, b: 0.2 };
  }
  return {
    r: Number.parseInt(full.slice(0, 2), 16) / 255,
    g: Number.parseInt(full.slice(2, 4), 16) / 255,
    b: Number.parseInt(full.slice(4, 6), 16) / 255,
  };
}

/** Strips characters outside WinAnsi (StandardFonts) so pdf-lib never throws on exotic glyphs. */
export function toWinAnsiSafe(text: string): string {
  return text.replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ').trim();
}

/** Places a drawn/uploaded PNG signature or typed signature onto the selected pages of a PDF. */
export async function signPdfBytes(bytes: Uint8Array, options: SignPdfOptions): Promise<Uint8Array> {
  if (!options.imageBytes && !options.typedText?.trim()) {
    throw new Error('Draw, upload, or type a signature first.');
  }
  if (options.pages.length === 0) {
    throw new Error('Choose at least one page to sign.');
  }
  const { PDFDocument, StandardFonts, rgb } = await loadPdfLib();
  const doc = await PDFDocument.load(bytes);
  const pageCount = doc.getPageCount();
  const pages = doc.getPages();

  const embedded = options.imageBytes ? await doc.embedPng(options.imageBytes) : null;
  const sigFont = await doc.embedFont(StandardFonts.TimesRomanItalic);
  const captionFont = await doc.embedFont(StandardFonts.Helvetica);

  const bx = clamp01(options.box.x);
  const by = clamp01(options.box.y);
  const bw = Math.max(0.05, Math.min(1 - bx, clamp01(options.box.width)));
  const bh = Math.max(0.03, Math.min(1 - by, clamp01(options.box.height)));
  const caption = options.caption ? toWinAnsiSafe(options.caption) : '';
  const typed = options.typedText ? toWinAnsiSafe(options.typedText) : '';

  const uniquePages = Array.from(new Set(options.pages));
  for (const pageNumber of uniquePages) {
    if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > pageCount) {
      throw new RangeError(`Page ${pageNumber} is outside 1..${pageCount}.`);
    }
    const page = pages[pageNumber - 1];
    if (!page) continue;
    const { width: pw, height: ph } = page.getSize();
    const targetW = bw * pw;
    const targetH = bh * ph;
    const x = bx * pw;
    const y = ph - (by + bh) * ph;

    if (embedded) {
      const scale = Math.min(targetW / embedded.width, targetH / embedded.height);
      const drawW = embedded.width * scale;
      const drawH = embedded.height * scale;
      page.drawImage(embedded, {
        x: x + (targetW - drawW) / 2,
        y: y + (targetH - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    } else if (typed) {
      const baseSize = Math.max(12, Math.min(36, targetH * 0.65));
      const textWidth = sigFont.widthOfTextAtSize(typed, baseSize);
      const fittedSize = textWidth > targetW ? Math.max(10, (baseSize * targetW) / textWidth) : baseSize;
      page.drawText(typed, {
        x,
        y: y + (targetH - fittedSize) / 2,
        size: fittedSize,
        font: sigFont,
        color: rgb(0.07, 0.14, 0.35),
      });
    }

    if (caption) {
      const capSize = 9;
      page.drawText(caption, {
        x,
        y: Math.max(8, y - capSize - 4),
        size: capSize,
        font: captionFont,
        color: rgb(0.32, 0.32, 0.32),
      });
    }
  }

  return doc.save({ useObjectStreams: true });
}

export type PageNumberPosition =
  | 'bottom-center'
  | 'bottom-right'
  | 'bottom-left'
  | 'top-center'
  | 'top-right'
  | 'top-left';

export type PageNumberFormat = 'number' | 'page-n' | 'n-of-total' | 'page-n-of-total';

export interface PageNumberOptions {
  readonly enabled: boolean;
  readonly position: PageNumberPosition;
  readonly format: PageNumberFormat;
  readonly startAt: number;
  readonly fontSize: number;
  readonly marginPt: number;
  readonly skipFirstPage: boolean;
  readonly colorHex: string;
}

export interface WatermarkOptions {
  readonly enabled: boolean;
  readonly text: string;
  readonly fontSize: number;
  readonly opacity: number;
  readonly angleDeg: number;
  readonly colorHex: string;
}

export interface StampPdfOptions {
  readonly rangeText?: string;
  readonly pageNumbers?: PageNumberOptions;
  readonly watermark?: WatermarkOptions;
}

export function formatPageLabel(format: PageNumberFormat, current: number, total: number): string {
  switch (format) {
    case 'number':
      return String(current);
    case 'page-n':
      return `Page ${current}`;
    case 'n-of-total':
      return `${current} / ${total}`;
    case 'page-n-of-total':
      return `Page ${current} of ${total}`;
  }
}

/** Adds page numbers and/or a text watermark to a PDF in one pass. */
export async function stampPdfBytes(bytes: Uint8Array, options: StampPdfOptions): Promise<Uint8Array> {
  const numOn = Boolean(options.pageNumbers?.enabled);
  const wmText = options.watermark?.enabled ? toWinAnsiSafe(options.watermark.text) : '';
  const wmOn = wmText.length > 0;
  if (!numOn && !wmOn) {
    throw new Error('Enable page numbers or enter watermark text first.');
  }

  const { PDFDocument, StandardFonts, degrees, rgb } = await loadPdfLib();
  const doc = await PDFDocument.load(bytes);
  const pageCount = doc.getPageCount();
  const targetPages = resolvePages(options.rangeText, pageCount);
  const pages = doc.getPages();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);

  const numCfg = options.pageNumbers;
  const wmCfg = options.watermark;

  for (const pageNumber of targetPages) {
    const page = pages[pageNumber - 1];
    if (!page) continue;
    const { width, height } = page.getSize();

    if (wmOn && wmCfg) {
      const size = Math.max(12, Math.min(144, Number.isFinite(wmCfg.fontSize) ? wmCfg.fontSize : 48));
      const opacity = Math.max(0.05, Math.min(1, Number.isFinite(wmCfg.opacity) ? wmCfg.opacity : 0.2));
      const angle = Number.isFinite(wmCfg.angleDeg) ? wmCfg.angleDeg : 45;
      const c = parseHexRgb(wmCfg.colorHex);
      const textWidth = boldFont.widthOfTextAtSize(wmText, size);
      const rad = (angle * Math.PI) / 180;
      // Center the rotated text bounding box on the page midpoint.
      const cx = width / 2;
      const cy = height / 2;
      const x = cx - (textWidth / 2) * Math.cos(rad) + (size / 2) * Math.sin(rad);
      const y = cy - (textWidth / 2) * Math.sin(rad) - (size / 2) * Math.cos(rad);
      page.drawText(wmText, {
        x,
        y,
        size,
        font: boldFont,
        color: rgb(c.r, c.g, c.b),
        opacity,
        rotate: degrees(angle),
      });
    }

    if (numOn && numCfg) {
      if (numCfg.skipFirstPage && pageNumber === 1) continue;
      const startAt = Number.isFinite(numCfg.startAt) ? Math.floor(numCfg.startAt) : 1;
      const displayNum = startAt + (pageNumber - 1) - (numCfg.skipFirstPage ? 1 : 0);
      const displayTotal = startAt + (pageCount - 1) - (numCfg.skipFirstPage ? 1 : 0);
      const label = formatPageLabel(numCfg.format, displayNum, Math.max(displayNum, displayTotal));
      const size = Math.max(8, Math.min(36, Number.isFinite(numCfg.fontSize) ? numCfg.fontSize : 11));
      const margin = Math.max(8, Math.min(120, Number.isFinite(numCfg.marginPt) ? numCfg.marginPt : 24));
      const c = parseHexRgb(numCfg.colorHex);
      const labelWidth = font.widthOfTextAtSize(label, size);

      const isTop = numCfg.position.startsWith('top-');
      const y = isTop ? height - margin - size : margin;
      let x = (width - labelWidth) / 2;
      if (numCfg.position.endsWith('-left')) x = margin;
      else if (numCfg.position.endsWith('-right')) x = width - margin - labelWidth;

      page.drawText(label, {
        x: Math.max(4, x),
        y: Math.max(4, y),
        size,
        font,
        color: rgb(c.r, c.g, c.b),
      });
    }
  }

  return doc.save({ useObjectStreams: true });
}
