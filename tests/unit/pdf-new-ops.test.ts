import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib';
import { describe, expect, it } from 'vitest';
import { extractPdfText, textItemsToString } from '@/lib/pdf/extract';
import {
  deletePagesPdfBytes,
  extractPagesPdfBytes,
  normalizeAngle,
  reorderPdfBytes,
  rotatePdfBytes,
} from '@/lib/pdf/page-ops';
import { decryptPdfBytes, encryptPdfBytes, INCORRECT_PASSWORD_MESSAGE } from '@/lib/pdf/qpdf';

/** Builds a PDF whose page N is N*100 points wide, so page identity survives copying. */
async function makePdf(pageCount: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let page = 1; page <= pageCount; page += 1) doc.addPage([page * 100, 500]);
  return doc.save();
}

async function pageWidths(bytes: Uint8Array): Promise<number[]> {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((page) => page.getWidth() / 100);
}

async function rotations(bytes: Uint8Array): Promise<number[]> {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((page) => page.getRotation().angle);
}

describe('normalizeAngle', () => {
  it('maps any multiple of 90 into 0..270', () => {
    expect(normalizeAngle(450)).toBe(90);
    expect(normalizeAngle(-90)).toBe(270);
    expect(normalizeAngle(360)).toBe(0);
  });
});

describe('rotatePdfBytes', () => {
  it('adds rotation to the existing angle and wraps at 360', async () => {
    const once = await rotatePdfBytes(await makePdf(3), { 1: 90, 2: 270, 3: -90 });
    expect(await rotations(once)).toEqual([90, 270, 270]);
    const twice = await rotatePdfBytes(once, { 1: 90, 2: 180 });
    expect(await rotations(twice)).toEqual([180, 90, 270]);
    const full = await rotatePdfBytes(twice, { 1: 180 });
    expect(await rotations(full)).toEqual([0, 90, 270]);
  });

  it('rejects pages that do not exist and angles that are not multiples of 90', async () => {
    const bytes = await makePdf(2);
    await expect(rotatePdfBytes(bytes, { 3: 90 })).rejects.toThrow(/Page 3 does not exist/);
    await expect(rotatePdfBytes(bytes, { 0: 90 })).rejects.toThrow(/Page 0/);
    await expect(rotatePdfBytes(bytes, { 1: 45 })).rejects.toThrow(/multiple of 90/);
  });
});

describe('reorderPdfBytes', () => {
  it('puts pages in the requested order', async () => {
    const out = await reorderPdfBytes(await makePdf(4), [4, 2, 1, 3]);
    expect(await pageWidths(out)).toEqual([4, 2, 1, 3]);
  });

  it('validates the order', async () => {
    const bytes = await makePdf(2);
    await expect(reorderPdfBytes(bytes, [])).rejects.toThrow(/at least one page/);
    await expect(reorderPdfBytes(bytes, [1, 5])).rejects.toThrow(/Page 5 does not exist/);
    await expect(reorderPdfBytes(bytes, [1.5])).rejects.toThrow(/does not exist/);
  });
});

describe('deletePagesPdfBytes', () => {
  it('removes the chosen pages', async () => {
    const out = await deletePagesPdfBytes(await makePdf(5), [2, 4, 4]);
    expect(await pageWidths(out)).toEqual([1, 3, 5]);
  });

  it('refuses to delete every page or a missing page', async () => {
    const bytes = await makePdf(2);
    await expect(deletePagesPdfBytes(bytes, [1, 2])).rejects.toThrow(/cannot delete every page/);
    await expect(deletePagesPdfBytes(bytes, [3])).rejects.toThrow(/Page 3 does not exist/);
    await expect(deletePagesPdfBytes(bytes, [])).rejects.toThrow(/at least one page/);
  });
});

describe('extractPagesPdfBytes', () => {
  it('keeps only the chosen pages in the given order', async () => {
    const out = await extractPagesPdfBytes(await makePdf(5), [5, 1, 3]);
    expect(await pageWidths(out)).toEqual([5, 1, 3]);
  });

  it('rejects an empty or invalid selection', async () => {
    const bytes = await makePdf(2);
    await expect(extractPagesPdfBytes(bytes, [])).rejects.toThrow(/at least one page/);
    await expect(extractPagesPdfBytes(bytes, [9])).rejects.toThrow(/Page 9/);
  });
});

describe('textItemsToString', () => {
  it('joins runs on one line and breaks on EOL and paragraph gaps', () => {
    const item = (str: string, x: number, y: number, width: number, hasEOL = false) => ({
      str,
      hasEOL,
      transform: [12, 0, 0, 12, x, y],
      width,
      height: 12,
    });
    const text = textItemsToString([
      item('Hello', 10, 700, 30),
      item('world', 45, 700, 30, true),
      item('Second line', 10, 686, 60),
      item('New paragraph', 10, 640, 80),
    ]);
    expect(text).toBe('Hello world\nSecond line\n\nNew paragraph');
  });
});

describe('extractPdfText', () => {
  it('reads text drawn with a standard font, per page and in range', async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const first = doc.addPage([400, 400]);
    first.drawText('Hello world', { x: 20, y: 300, font, size: 14 });
    first.drawText('Line two', { x: 20, y: 282, font, size: 14 });
    const second = doc.addPage([400, 400]);
    second.drawText('Page two text', { x: 20, y: 300, font, size: 14 });
    const bytes = await doc.save();

    const progress: number[] = [];
    const all = await extractPdfText(bytes, { onProgress: (current) => progress.push(current) });
    expect(all.pages.map((page) => page.pageNumber)).toEqual([1, 2]);
    expect(all.pages[0]?.text).toBe('Hello world\nLine two');
    expect(all.pages[1]?.text).toBe('Page two text');
    expect(all.fullText).toBe('Hello world\nLine two\n\nPage two text');
    expect(progress).toEqual([1, 2]);

    const only = await extractPdfText(bytes, { rangeText: '2' });
    expect(only.pages).toEqual([{ pageNumber: 2, text: 'Page two text' }]);
    await expect(extractPdfText(bytes, { rangeText: '5' })).rejects.toThrow(/only 2 pages/);
  });
});

describe('encryptPdfBytes and decryptPdfBytes (qpdf-wasm)', () => {
  it('round trips with AES-256 and rejects a wrong password', { timeout: 60_000 }, async () => {
    const original = await makePdf(3);
    const encrypted = await encryptPdfBytes(original, {
      userPassword: 'open-me',
      ownerPassword: 'owner-secret',
      allowPrint: false,
      allowModify: false,
      allowExtract: true,
    });
    expect(new TextDecoder('latin1').decode(encrypted)).toMatch(/\/Encrypt/);
    await expect(PDFDocument.load(encrypted)).rejects.toThrow(/encrypted/i);

    await expect(decryptPdfBytes(encrypted, 'wrong')).rejects.toThrow(INCORRECT_PASSWORD_MESSAGE);

    const unlocked = await decryptPdfBytes(encrypted, 'open-me');
    expect((await PDFDocument.load(unlocked)).getPageCount()).toBe(3);
    const byOwner = await decryptPdfBytes(encrypted, 'owner-secret');
    expect(await pageWidths(byOwner)).toEqual([1, 2, 3]);
  });

  it('needs a password and reports broken input', async () => {
    const original = await makePdf(1);
    await expect(encryptPdfBytes(original, { userPassword: '' })).rejects.toThrow(/Enter a password/);
    const ownerOnly = await encryptPdfBytes(original, { userPassword: '', ownerPassword: '-dash start' });
    expect((await PDFDocument.load(await decryptPdfBytes(ownerOnly, ''))).getPageCount()).toBe(1);
    await expect(decryptPdfBytes(new Uint8Array([1, 2, 3]), 'x')).rejects.toThrow(
      /Could not unlock this PDF/,
    );
  });
});
