import { PDFDocument } from '@cantoo/pdf-lib';
import { unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { A4_PORTRAIT, LETTER_PORTRAIT, mmToPoints, placeOnPage } from '@/lib/pdf/image-utils';
import {
  buildSplitGroups,
  COMPRESS_PRESETS,
  isImageFile,
  isPdfFile,
  sanitizeFileStem,
} from '@/lib/pdf/options';
import {
  compressPdfLosslessBytes,
  createZipBytes,
  getPdfPageCount,
  imagesToPdfBytes,
  mergePdfBytes,
  splitPdfBytes,
} from '@/lib/pdf/pdf-ops';
import { describeFileError, groupFileName, parsePageRanges, sizeChange } from '@/lib/pdf/pdf-utils';
import { getPdfTool, getRelatedTools, PDF_TOOLS, type PdfToolSlug, pdfToolHref } from '@/lib/pdf/registry';
import { buildFaqJsonLd, buildHowToJsonLd } from '@/lib/seo';

async function makePdf(pages: number, width = 200, title?: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i += 1) doc.addPage([width + i, 300]);
  if (title) {
    doc.setTitle(title);
    doc.setAuthor('Someone');
  }
  return doc.save();
}

// 1x1 red PNG.
const PNG_1X1 = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg=='),
  (c) => c.charCodeAt(0),
);

describe('merge', () => {
  it('joins pages in input order', async () => {
    const merged = await mergePdfBytes([await makePdf(2, 100), await makePdf(3, 500)]);
    const doc = await PDFDocument.load(merged);
    expect(doc.getPageCount()).toBe(5);
    expect(doc.getPage(0).getWidth()).toBe(100);
    expect(doc.getPage(2).getWidth()).toBe(500);
  });
  it('needs at least two files', async () => {
    await expect(mergePdfBytes([await makePdf(1)])).rejects.toThrow(/at least two/);
  });
  it('rejects a file that is not a PDF', async () => {
    await expect(mergePdfBytes([await makePdf(1), new TextEncoder().encode('hello')])).rejects.toThrow();
  });
});

describe('split', () => {
  it('creates one file per group with the right pages', async () => {
    const source = await makePdf(5, 100);
    const parts = await splitPdfBytes(source, [[1, 2], [4], [5]]);
    expect(parts).toHaveLength(3);
    expect(await getPdfPageCount(parts[0] as Uint8Array)).toBe(2);
    const last = await PDFDocument.load(parts[2] as Uint8Array);
    expect(last.getPage(0).getWidth()).toBe(104);
  });
  it('rejects pages outside the document', async () => {
    await expect(splitPdfBytes(await makePdf(2), [[3]])).rejects.toThrow(RangeError);
  });
  it('builds groups for each mode', () => {
    expect(buildSplitGroups('ranges', 10, '1-3, 8-', 2)).toEqual({
      ok: true,
      groups: [
        [1, 2, 3],
        [8, 9, 10],
      ],
    });
    expect(buildSplitGroups('every', 3, '', 2)).toEqual({ ok: true, groups: [[1], [2], [3]] });
    expect(buildSplitGroups('chunks', 5, '', 2)).toEqual({ ok: true, groups: [[1, 2], [3, 4], [5]] });
    expect(buildSplitGroups('chunks', 5, '', 0).ok).toBe(false);
    expect(buildSplitGroups('ranges', 0, '1', 2).ok).toBe(false);
  });
  it('parses and rejects page ranges', () => {
    expect(parsePageRanges('2', 3)).toEqual({ ok: true, groups: [[2]] });
    for (const bad of ['', 'x', '0', '4-2', '9']) expect(parsePageRanges(bad, 5).ok).toBe(false);
  });
  it('names split outputs', () => {
    expect(groupFileName('report.pdf', [3])).toBe('report-page-3.pdf');
    expect(groupFileName('report.pdf', [1, 2, 3])).toBe('report-pages-1-3.pdf');
  });
});

describe('compress (lossless)', () => {
  it('keeps pages and clears metadata', async () => {
    const out = await compressPdfLosslessBytes(await makePdf(3, 200, 'Secret title'), {
      stripMetadata: true,
    });
    const doc = await PDFDocument.load(out);
    expect(doc.getPageCount()).toBe(3);
    expect(doc.getTitle() ?? '').toBe('');
    expect(doc.getAuthor() ?? '').toBe('');
  });
  it('keeps metadata when asked', async () => {
    const out = await compressPdfLosslessBytes(await makePdf(1, 200, 'Kept'), { stripMetadata: false });
    expect(out.byteLength).toBeGreaterThan(0);
    expect(await getPdfPageCount(out)).toBe(1);
  });
  it('reports size change', () => {
    expect(sizeChange(1000, 750)).toEqual({ savedBytes: 250, percent: 25 });
    expect(sizeChange(0, 10).percent).toBeNull();
  });
  it('has strong presets with valid ranges', () => {
    for (const preset of Object.values(COMPRESS_PRESETS)) {
      expect(preset.quality).toBeGreaterThan(0);
      expect(preset.quality).toBeLessThanOrEqual(1);
      expect(preset.scale).toBeGreaterThan(0);
    }
  });
});

describe('images to PDF', () => {
  it('makes one A4 page per image, centred inside the margin', async () => {
    const pdf = await imagesToPdfBytes(
      [
        { bytes: PNG_1X1, format: 'png' },
        { bytes: PNG_1X1, format: 'png' },
      ],
      'a4-portrait',
      24,
    );
    const doc = await PDFDocument.load(pdf);
    expect(doc.getPageCount()).toBe(2);
    expect(doc.getPage(0).getWidth()).toBeCloseTo(A4_PORTRAIT.width, 1);
  });
  it('sizes pages to the image in fit mode, and supports Letter', async () => {
    const fit = await PDFDocument.load(
      await imagesToPdfBytes([{ bytes: PNG_1X1, format: 'png' }], 'fit-image'),
    );
    expect(fit.getPage(0).getWidth()).toBe(1);
    const letter = await PDFDocument.load(
      await imagesToPdfBytes([{ bytes: PNG_1X1, format: 'png' }], 'letter-portrait'),
    );
    expect(letter.getPage(0).getHeight()).toBe(LETTER_PORTRAIT.height);
  });
  it('needs at least one image', async () => {
    await expect(imagesToPdfBytes([], 'a4-portrait')).rejects.toThrow(/at least one image/);
  });
  it('places images inside the page box', () => {
    const box = placeOnPage(1000, 500, { width: 600, height: 800 }, 50);
    expect(box.width).toBe(500);
    expect(box.height).toBe(250);
    expect(box.x).toBe(50);
    expect(mmToPoints(25.4)).toBe(72);
  });
});

describe('ZIP export (split and PDF to images)', () => {
  it('stores every file and de-duplicates names', async () => {
    const zip = await createZipBytes([
      { name: 'a.pdf', bytes: new Uint8Array([1, 2]) },
      { name: 'a.pdf', bytes: new Uint8Array([3]) },
      { name: 'page-1.png', bytes: new Uint8Array([4]) },
    ]);
    const files = unzipSync(zip);
    expect(Object.keys(files).sort()).toEqual(['a-1.pdf', 'a.pdf', 'page-1.png']);
    expect(Array.from(files['a-1.pdf'] ?? [])).toEqual([3]);
  });
  it('rejects an empty list', async () => {
    await expect(createZipBytes([])).rejects.toThrow();
  });
});

describe('helpers', () => {
  it('sanitizes file names', () => {
    expect(sanitizeFileStem('  my: report.pdf ', 'x')).toBe('my- report');
    expect(sanitizeFileStem('...', 'fallback')).toBe('fallback');
  });
  it('detects file types', () => {
    expect(isPdfFile({ name: 'a.PDF', type: '' })).toBe(true);
    expect(isPdfFile({ name: 'a.txt', type: 'text/plain' })).toBe(false);
    expect(isImageFile({ name: 'a.webp', type: '' })).toBe(true);
  });
  it('explains password and invalid file errors', () => {
    expect(describeFileError(new Error('Input document is encrypted'))).toMatch(/password/);
    expect(describeFileError(new Error('No PDF header found'), 'x.pdf')).toMatch(/^x.pdf: .*valid PDF/);
  });
});

describe('tool catalogue and structured data', () => {
  const CORE_SLUGS: readonly PdfToolSlug[] = ['merge', 'split', 'compress', 'pdf-to-images', 'images-to-pdf'];

  it('defines the five core tools under /pdf/ with steps and FAQs', () => {
    const slugs = PDF_TOOLS.map((t) => t.slug);
    for (const slug of CORE_SLUGS) {
      expect(slugs).toContain(slug);
      const tool = getPdfTool(slug);
      expect(pdfToolHref(tool.slug)).toBe(`/pdf/${tool.slug}/`);
      expect(tool.steps.length).toBeGreaterThanOrEqual(3);
      expect(tool.faqs.length).toBeGreaterThanOrEqual(3);
      const related = getRelatedTools(tool.slug);
      expect(related.length).toBeGreaterThanOrEqual(4);
      expect(related.every((item) => item.slug !== tool.slug)).toBe(true);
    }
  });

  it('builds HowTo and FAQPage JSON-LD', () => {
    const tool = getPdfTool('merge');
    const howTo = buildHowToJsonLd({
      name: tool.howToTitle,
      description: tool.description,
      toolName: tool.name,
      pathname: pdfToolHref(tool.slug),
      steps: tool.steps,
    });
    expect(howTo['@type']).toBe('HowTo');
    expect((howTo.step as unknown[]).length).toBe(tool.steps.length);
    const faq = buildFaqJsonLd(tool.faqs);
    expect(faq['@type']).toBe('FAQPage');
    expect((faq.mainEntity as unknown[]).length).toBe(tool.faqs.length);
  });
});
