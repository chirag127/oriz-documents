import { readFile } from 'node:fs/promises';
import { PDFDocument, rgb, StandardFonts } from '@cantoo/pdf-lib';
import type { Download } from '@playwright/test';

/** Creates a small PDF with visible text on every page. */
export async function makePdf(pages: number, label: string): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= pages; i += 1) {
    const page = doc.addPage([300, 400]);
    page.drawText(`${label} page ${i}`, { x: 30, y: 350, size: 18, font, color: rgb(0.1, 0.1, 0.1) });
    page.drawRectangle({ x: 30, y: 60, width: 240, height: 200, color: rgb(0.2, 0.4, 0.8) });
  }
  doc.setTitle(`${label} title`);
  return Buffer.from(await doc.save());
}

export async function downloadBytes(download: Download): Promise<Buffer> {
  const path = await download.path();
  return readFile(path);
}

export async function readPdfInfo(bytes: Buffer): Promise<{ pageCount: number; rotations: number[] }> {
  const doc = await PDFDocument.load(bytes);
  return {
    pageCount: doc.getPageCount(),
    rotations: doc.getPages().map((page) => page.getRotation().angle),
  };
}
