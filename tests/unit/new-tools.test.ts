import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib';
import { describe, expect, it } from 'vitest';
import { detectGstMode, gstinCheckDigit, parseGstin, searchHsnSac } from '@/lib/invoice/gst';
import { buildUpiUri, isValidUpiId, renderUpiQrSvg } from '@/lib/invoice/upi';
import {
  formatPageLabel,
  parseHexRgb,
  signPdfBytes,
  stampPdfBytes,
  toWinAnsiSafe,
} from '@/lib/pdf/annotate-ops';
import { extractPdfText } from '@/lib/pdf/extract';
import { fillPdfFormBytes, inspectPdfFormFields } from '@/lib/pdf/forms';
import { extractDocumentFields, fieldsToCsv } from '@/lib/pdf/ocr';
import { findTextRedactionRects, redactPdfBytes } from '@/lib/pdf/redact';
import { buildQaPrompt, extractiveSummary, findRelevantPassages, splitSentences } from '@/lib/pdf/summarize';

async function textPdf(lines: readonly string[], pages = 1): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let p = 0; p < pages; p += 1) {
    const page = doc.addPage([400, 500]);
    lines.forEach((line, i) => {
      page.drawText(line, { x: 30, y: 450 - i * 20, size: 12, font });
    });
  }
  return doc.save();
}

// 1x1 transparent PNG.
const PNG_1X1 = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='),
  (c) => c.charCodeAt(0),
);

describe('GSTIN', () => {
  it('validates format, state and check digit', () => {
    const ok = parseGstin('27aapfu0939f1zv');
    expect(ok.valid).toBe(true);
    expect(ok.stateName).toBe('Maharashtra');
    expect(ok.pan).toBe('AAPFU0939F');
    expect(gstinCheckDigit('29AAGCB7383J1Z')).toBe('4');
    const bad = parseGstin('07AAACI1681G1ZU');
    expect(bad.valid).toBe(false);
    expect(bad.reason).toMatch(/Check digit mismatch \(expected R\)/);
    expect(parseGstin('12345').valid).toBe(false);
  });

  it('detects intra and inter state supply', () => {
    expect(detectGstMode('27AAPFU0939F1ZV', '27AAPFU0939F1ZV')).toBe('intra');
    expect(detectGstMode('27AAPFU0939F1ZV', '29AAGCB7383J1Z4')).toBe('inter');
    expect(detectGstMode('27AAPFU0939F1ZV', '')).toBeNull();
  });

  it('finds HSN and SAC codes by code or keyword', () => {
    expect(searchHsnSac('software')[0]?.code).toBe('998314');
    expect(searchHsnSac('8471')[0]?.kind).toBe('HSN');
    expect(searchHsnSac('zzzz-nothing')).toEqual([]);
  });
});

describe('UPI', () => {
  it('builds an NPCI upi://pay link and an SVG QR', () => {
    expect(isValidUpiId('acme@okhdfcbank')).toBe(true);
    expect(isValidUpiId('not a vpa')).toBe(false);
    const uri = buildUpiUri({
      upiId: 'acme@okhdfcbank',
      payeeName: 'Acme',
      amount: 1180,
      invoiceNumber: 'INV-1',
    });
    expect(uri).toBe('upi://pay?pa=acme%40okhdfcbank&pn=Acme&cu=INR&am=1180.00&tn=Invoice+INV-1');
    const qr = renderUpiQrSvg({ upiId: 'acme@okhdfcbank', payeeName: 'Acme', amount: 10 });
    expect(qr?.svg).toContain('<svg');
    expect(renderUpiQrSvg({ upiId: 'bad', payeeName: 'x', amount: 1 })).toBeNull();
  });
});

describe('annotate ops', () => {
  it('formats labels, colors and WinAnsi text', () => {
    expect(formatPageLabel('page-n-of-total', 2, 5)).toBe('Page 2 of 5');
    expect(parseHexRgb('#ff0000')).toEqual({ r: 1, g: 0, b: 0 });
    expect(toWinAnsiSafe('Hi ✓ there')).toBe('Hi   there');
  });

  it('stamps page numbers and a watermark onto every page', async () => {
    const out = await stampPdfBytes(await textPdf(['Body'], 3), {
      pageNumbers: {
        enabled: true,
        position: 'bottom-center',
        format: 'page-n-of-total',
        startAt: 1,
        fontSize: 11,
        marginPt: 24,
        skipFirstPage: false,
        colorHex: '#333333',
      },
      watermark: {
        enabled: true,
        text: 'CONFIDENTIAL',
        fontSize: 48,
        opacity: 0.2,
        angleDeg: 45,
        colorHex: '#999999',
      },
    });
    const text = await extractPdfText(out);
    expect(text.pages[2]?.text).toContain('Page 3 of 3');
    expect(text.fullText).toContain('CONFIDENTIAL');
    await expect(stampPdfBytes(await textPdf(['x']), {})).rejects.toThrow(/Enable page numbers/);
  });

  it('signs pages with a typed or image signature', async () => {
    const typed = await signPdfBytes(await textPdf(['Agreement'], 2), {
      pages: [2],
      typedText: 'Ada Lovelace',
      caption: 'Signed 2026-12-11',
      box: { x: 0.5, y: 0.8, width: 0.4, height: 0.1 },
    });
    const text = await extractPdfText(typed);
    expect(text.pages[1]?.text).toContain('Ada Lovelace');
    expect(text.pages[0]?.text).not.toContain('Ada Lovelace');
    const img = await signPdfBytes(await textPdf(['x']), {
      pages: [1],
      imageBytes: PNG_1X1,
      box: { x: 0.1, y: 0.1, width: 0.3, height: 0.1 },
    });
    expect((await PDFDocument.load(img)).getPageCount()).toBe(1);
    await expect(
      signPdfBytes(await textPdf(['x']), { pages: [1], box: { x: 0, y: 0, width: 1, height: 1 } }),
    ).rejects.toThrow(/signature first/);
  });
});

describe('forms', () => {
  it('reads, fills and flattens AcroForm fields, and adds overlays', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([400, 400]);
    const form = doc.getForm();
    form.createTextField('name').addToPage(page, { x: 20, y: 300, width: 200, height: 24 });
    form.createCheckBox('agree').addToPage(page, { x: 20, y: 250, width: 16, height: 16 });
    const dd = form.createDropdown('city');
    dd.addOptions(['Pune', 'Delhi']);
    dd.addToPage(page, { x: 20, y: 200, width: 120, height: 24 });
    const bytes = await doc.save();

    const fields = await inspectPdfFormFields(bytes);
    expect(fields.map((f) => `${f.name}:${f.kind}`)).toEqual([
      'name:text',
      'agree:checkbox',
      'city:dropdown',
    ]);
    expect(fields[2]?.options).toEqual(['Pune', 'Delhi']);

    const filled = await fillPdfFormBytes(bytes, { values: { name: 'Ravi', agree: true, city: 'Delhi' } });
    const after = await inspectPdfFormFields(filled);
    expect(after.find((f) => f.name === 'name')?.value).toBe('Ravi');
    expect(after.find((f) => f.name === 'agree')?.value).toBe(true);
    expect(after.find((f) => f.name === 'city')?.value).toBe('Delhi');

    const flat = await fillPdfFormBytes(bytes, {
      values: { name: 'Ravi' },
      flatten: true,
      overlays: [{ id: 'o1', pageNumber: 1, x: 0.1, y: 0.9, text: 'Overlay note', fontSize: 12 }],
    });
    expect(await inspectPdfFormFields(flat)).toEqual([]);
    expect((await extractPdfText(flat)).fullText).toContain('Overlay note');
  });
});

describe('redact', () => {
  it('finds text boxes and overlays black rectangles', async () => {
    const bytes = await textPdf(['Contact ravi@example.com today', 'PAN ABCDE1234F'], 2);
    const hits = await findTextRedactionRects(bytes, /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    expect(hits).toHaveLength(2);
    expect(hits[0]?.label).toBe('ravi@example.com');
    for (const hit of hits) {
      expect(hit.box.x).toBeGreaterThan(0);
      expect(hit.box.width).toBeLessThan(1);
    }
    expect(await findTextRedactionRects(bytes, '   ')).toEqual([]);
    const out = await redactPdfBytes(bytes, hits, { mode: 'overlay' });
    expect((await PDFDocument.load(out)).getPageCount()).toBe(2);
    await expect(redactPdfBytes(bytes, [])).rejects.toThrow(/at least one/);
  });
});

describe('summary and Q&A', () => {
  const text =
    'Solar panels convert sunlight into electricity using photovoltaic cells. ' +
    'The cells are made from silicon wafers that release electrons when light hits them. ' +
    'Inverters change the direct current from the panels into alternating current for homes. ' +
    'Battery storage keeps surplus electricity for use at night or during outages. ' +
    'Net metering lets households sell surplus electricity back to the grid operator. ' +
    'Maintenance is minimal, mostly cleaning dust from the panels every few months.';

  it('splits sentences and ranks an extractive summary in document order', () => {
    expect(splitSentences(text)).toHaveLength(6);
    const summary = extractiveSummary(text, 3);
    expect(summary.sentences).toHaveLength(3);
    const order = summary.sentences.map((s) => text.indexOf(s));
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(summary.keywords).toContain('electricity');
  });

  it('retrieves passages and builds a grounded prompt with page numbers', () => {
    const pages = [
      { pageNumber: 1, text: 'Introduction to the report.' },
      { pageNumber: 2, text: 'Battery storage keeps surplus electricity for night use.' },
    ];
    expect(findRelevantPassages(pages, 'battery storage at night')[0]?.pageNumber).toBe(2);
    expect(buildQaPrompt(pages, 'battery storage?')).toContain('[Page 2]');
  });
});

describe('document field extraction', () => {
  it('pulls GSTIN, PAN, IFSC, dates, amounts, emails, UPI and phones from OCR text', () => {
    const fields = extractDocumentFields(
      'Tax Invoice INV-2026-118\nGSTIN: 27AAPFU0939F1ZV\nPAN of buyer: BBBBB2222B\nIFSC HDFC0001234\n' +
        'Date: 11/12/2026  Total ₹1,180.00\nbilling@acme.in  Pay acme@okhdfcbank  +91 98765 43210\nPune 411001',
    );
    const by = (kind: string) => fields.filter((f) => f.kind === kind).map((f) => f.value);
    expect(by('gstin')).toEqual(['27AAPFU0939F1ZV']);
    expect(by('pan')).toEqual(['BBBBB2222B']);
    expect(by('ifsc')).toEqual(['HDFC0001234']);
    expect(by('invoice-no')).toEqual(['INV-2026-118']);
    expect(by('date')).toEqual(['11/12/2026']);
    expect(by('amount')).toEqual(['₹1,180.00']);
    expect(by('email')).toContain('billing@acme.in');
    expect(by('upi')).toEqual(['acme@okhdfcbank']);
    expect(by('phone').length).toBe(1);
    expect(by('pincode')).toEqual(['411001']);
    expect(fieldsToCsv(fields.slice(0, 1))).toBe(
      'Field,Value,Note\n"GSTIN","27AAPFU0939F1ZV","Maharashtra (checksum OK)"',
    );
  });
});
