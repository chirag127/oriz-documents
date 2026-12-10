// Isomorphic PDF manipulation powered by @cantoo/pdf-lib (MIT) and fflate (MIT).
// Heavy libraries are loaded dynamically so initial page JS stays small (<100 KB budget).
import { A4_LANDSCAPE, A4_PORTRAIT, LETTER_PORTRAIT, placeOnPage, type Size } from './image-utils';

export type PdfPageSizeMode = 'a4-portrait' | 'a4-landscape' | 'letter-portrait' | 'fit-image';

export interface PdfImageInput {
  readonly bytes: Uint8Array;
  readonly format: 'jpeg' | 'png';
}

export interface CompressLosslessOptions {
  readonly stripMetadata: boolean;
}

export interface ZipEntryInput {
  readonly name: string;
  readonly bytes: Uint8Array;
}

async function loadPdfLib() {
  return import('@cantoo/pdf-lib');
}

export async function getPdfPageCount(bytes: Uint8Array): Promise<number> {
  const { PDFDocument } = await loadPdfLib();
  const doc = await PDFDocument.load(bytes);
  return doc.getPageCount();
}

export async function mergePdfBytes(inputs: readonly Uint8Array[]): Promise<Uint8Array> {
  if (inputs.length < 2) {
    throw new Error('Choose at least two PDF files to merge.');
  }
  const { PDFDocument } = await loadPdfLib();
  const merged = await PDFDocument.create();
  for (const bytes of inputs) {
    const doc = await PDFDocument.load(bytes);
    const pages = await merged.copyPages(doc, doc.getPageIndices());
    for (const page of pages) {
      merged.addPage(page);
    }
  }
  return merged.save({ useObjectStreams: true });
}

export async function splitPdfBytes(
  bytes: Uint8Array,
  groups: readonly (readonly number[])[],
): Promise<Uint8Array[]> {
  if (groups.length === 0) {
    throw new Error('Choose at least one page group to split.');
  }
  const { PDFDocument } = await loadPdfLib();
  const source = await PDFDocument.load(bytes);
  const pageCount = source.getPageCount();
  const outputs: Uint8Array[] = [];

  for (const group of groups) {
    if (group.length === 0) {
      throw new Error('Each split group must contain at least one page.');
    }
    const indices = group.map((pageNumber) => {
      if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > pageCount) {
        throw new RangeError(`Page ${pageNumber} is outside 1..${pageCount}.`);
      }
      return pageNumber - 1;
    });
    const out = await PDFDocument.create();
    const copied = await out.copyPages(source, indices);
    for (const page of copied) {
      out.addPage(page);
    }
    outputs.push(await out.save({ useObjectStreams: true }));
  }

  return outputs;
}

/**
 * Lossless structural compression: copies pages into a fresh PDF with object streams enabled
 * and optionally clears metadata fields. Preserves vector text and searchability.
 */
export async function compressPdfLosslessBytes(
  bytes: Uint8Array,
  options: CompressLosslessOptions = { stripMetadata: true },
): Promise<Uint8Array> {
  const { PDFDocument } = await loadPdfLib();
  const source = await PDFDocument.load(bytes);
  const clean = await PDFDocument.create();
  const pages = await clean.copyPages(source, source.getPageIndices());
  for (const page of pages) {
    clean.addPage(page);
  }
  if (options.stripMetadata) {
    clean.setTitle('');
    clean.setAuthor('');
    clean.setSubject('');
    clean.setKeywords([]);
    clean.setProducer('');
    clean.setCreator('');
  }
  return clean.save({ useObjectStreams: true });
}

const DEFAULT_MARGIN_PT = 24;

function resolvePageSize(mode: Exclude<PdfPageSizeMode, 'fit-image'>): Size {
  switch (mode) {
    case 'a4-landscape':
      return A4_LANDSCAPE;
    case 'letter-portrait':
      return LETTER_PORTRAIT;
    default:
      return A4_PORTRAIT;
  }
}

export async function imagesToPdfBytes(
  images: readonly PdfImageInput[],
  pageMode: PdfPageSizeMode,
  marginPt: number = DEFAULT_MARGIN_PT,
): Promise<Uint8Array> {
  if (images.length === 0) {
    throw new Error('Add at least one image.');
  }
  const { PDFDocument } = await loadPdfLib();
  const pdf = await PDFDocument.create();
  for (const item of images) {
    const embedded = item.format === 'png' ? await pdf.embedPng(item.bytes) : await pdf.embedJpg(item.bytes);
    if (pageMode === 'fit-image') {
      const page = pdf.addPage([embedded.width, embedded.height]);
      page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
    } else {
      const pageSize = resolvePageSize(pageMode);
      const page = pdf.addPage([pageSize.width, pageSize.height]);
      const box = placeOnPage(embedded.width, embedded.height, pageSize, marginPt);
      page.drawImage(embedded, { x: box.x, y: box.y, width: box.width, height: box.height });
    }
  }
  return pdf.save({ useObjectStreams: true });
}

/** Packages multiple binary files into a stored (level 0) ZIP archive using fflate. */
export async function createZipBytes(entries: readonly ZipEntryInput[]): Promise<Uint8Array> {
  if (entries.length === 0) {
    throw new Error('No files to archive.');
  }
  const { zipSync } = await import('fflate');
  const seen = new Map<string, number>();
  const files: Record<string, [Uint8Array, { level: 0 }]> = {};
  for (const entry of entries) {
    const count = seen.get(entry.name) ?? 0;
    seen.set(entry.name, count + 1);
    const uniqueName = count === 0 ? entry.name : deduplicateName(entry.name, count);
    files[uniqueName] = [entry.bytes, { level: 0 }];
  }
  return zipSync(files);
}

function deduplicateName(name: string, index: number): string {
  const dot = name.lastIndexOf('.');
  if (dot <= 0) return `${name}-${index}`;
  return `${name.slice(0, dot)}-${index}${name.slice(dot)}`;
}
