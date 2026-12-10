// Page-level PDF edits (rotate, reorder, delete, extract) powered by @cantoo/pdf-lib (MIT).
// Isomorphic: runs in the browser and in Node (Vitest). pdf-lib is loaded only when a function runs.

async function loadPdfLib() {
  return import('@cantoo/pdf-lib');
}

function assertPage(pageNumber: number, pageCount: number): void {
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > pageCount) {
    throw new RangeError(
      `Page ${pageNumber} does not exist. This PDF has ${pageCount} page${pageCount === 1 ? '' : 's'}.`,
    );
  }
}

/** Normalizes any whole-degree angle into 0, 90, 180 or 270. */
export function normalizeAngle(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

/**
 * Adds clockwise rotation (in degrees, a multiple of 90) to the given 1-based pages.
 * The change is added to each page's existing rotation, so a page already at 90 plus 90 ends at 180.
 */
export async function rotatePdfBytes(
  bytes: Uint8Array,
  rotations: Readonly<Record<number, number>>,
): Promise<Uint8Array> {
  const { PDFDocument, degrees } = await loadPdfLib();
  const doc = await PDFDocument.load(bytes);
  const pageCount = doc.getPageCount();
  const pages = doc.getPages();
  for (const [key, delta] of Object.entries(rotations)) {
    const pageNumber = Number(key);
    assertPage(pageNumber, pageCount);
    if (!Number.isInteger(delta) || delta % 90 !== 0) {
      throw new RangeError(`Page ${pageNumber}: rotation must be a multiple of 90 degrees.`);
    }
    const page = pages[pageNumber - 1];
    if (!page) continue;
    const current = page.getRotation().angle;
    page.setRotation(degrees(normalizeAngle(current + delta)));
  }
  return doc.save({ useObjectStreams: true });
}

/** Copies the given 1-based pages, in the given order, into a new PDF. */
async function copyPagesInOrder(bytes: Uint8Array, pageNumbers: readonly number[]): Promise<Uint8Array> {
  const { PDFDocument } = await loadPdfLib();
  const source = await PDFDocument.load(bytes);
  const pageCount = source.getPageCount();
  for (const pageNumber of pageNumbers) assertPage(pageNumber, pageCount);
  const out = await PDFDocument.create();
  const copied = await out.copyPages(
    source,
    pageNumbers.map((pageNumber) => pageNumber - 1),
  );
  for (const page of copied) out.addPage(page);
  return out.save({ useObjectStreams: true });
}

/** Builds a new PDF with the pages in `pageOrder` (1-based page numbers). */
export async function reorderPdfBytes(bytes: Uint8Array, pageOrder: readonly number[]): Promise<Uint8Array> {
  if (pageOrder.length === 0) {
    throw new Error('Choose a page order with at least one page.');
  }
  return copyPagesInOrder(bytes, pageOrder);
}

/** Removes the given 1-based pages. Refuses to remove every page. */
export async function deletePagesPdfBytes(
  bytes: Uint8Array,
  pagesToDelete: readonly number[],
): Promise<Uint8Array> {
  if (pagesToDelete.length === 0) {
    throw new Error('Choose at least one page to delete.');
  }
  const { PDFDocument } = await loadPdfLib();
  const doc = await PDFDocument.load(bytes);
  const pageCount = doc.getPageCount();
  const unique = Array.from(new Set(pagesToDelete));
  for (const pageNumber of unique) assertPage(pageNumber, pageCount);
  if (unique.length >= pageCount) {
    throw new Error('You cannot delete every page. Keep at least one page in the PDF.');
  }
  // Remove from the end so earlier indices stay valid.
  for (const pageNumber of unique.sort((a, b) => b - a)) {
    doc.removePage(pageNumber - 1);
  }
  return doc.save({ useObjectStreams: true });
}

/** Creates a new PDF that contains only the given 1-based pages, in the given order. */
export async function extractPagesPdfBytes(
  bytes: Uint8Array,
  pagesToKeep: readonly number[],
): Promise<Uint8Array> {
  if (pagesToKeep.length === 0) {
    throw new Error('Choose at least one page to extract.');
  }
  return copyPagesInOrder(bytes, pagesToKeep);
}
