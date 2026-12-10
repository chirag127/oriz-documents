import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { downloadBytes, makePdf, readPdfInfo } from './fixtures';

const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const ALL_ROUTES = [
  '/',
  '/pdf/',
  '/pdf/merge/',
  '/pdf/split/',
  '/pdf/compress/',
  '/pdf/pdf-to-images/',
  '/pdf/images-to-pdf/',
  '/pdf/rotate/',
  '/pdf/reorder/',
  '/pdf/delete-pages/',
  '/pdf/extract-pages/',
  '/pdf/extract-text/',
  '/pdf/extract-images/',
  '/pdf/sign/',
  '/pdf/fill-forms/',
  '/pdf/redact/',
  '/pdf/watermark/',
  '/pdf/ocr-fields/',
  '/pdf/summarize/',
  '/pdf/encrypt/',
  '/pdf/decrypt/',
  '/invoice/',
  '/resume/',
  '/privacy/',
] as const;

const PDF_TOOL_ROUTES = ALL_ROUTES.filter((route) => route.startsWith('/pdf/') && route !== '/pdf/');

async function expectNoSeriousViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  const severe = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(severe.map((v) => `${v.impact} ${v.id}: ${v.nodes.length}`)).toEqual([]);
}

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

for (const route of ALL_ROUTES) {
  test(`smoke: ${route} loads cleanly and passes axe`, async ({ page }) => {
    const errors = trackErrors(page);
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://oriz.in${route}`);

    if (PDF_TOOL_ROUTES.includes(route)) {
      const types = await page
        .locator('script[type="application/ld+json"]')
        .evaluateAll((nodes) => nodes.map((n) => JSON.parse(n.textContent ?? '{}')['@type'] as string));
      expect(types).toEqual(expect.arrayContaining(['WebApplication', 'HowTo', 'FAQPage', 'BreadcrumbList']));
    }

    await expectNoSeriousViolations(page);
    expect(errors).toEqual([]);
  });
}

test('smoke: unknown route renders 404 page cleanly', async ({ page }) => {
  const errors = trackErrors(page);
  const response = await page.goto('/does-not-exist/');
  expect(response?.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText('Page not found');
  await expectNoSeriousViolations(page);
  // Ignore the browser's own "Failed to load resource: 404" console entry.
  expect(errors.filter((e) => !e.includes('404'))).toEqual([]);
});

test('merge flow: combines two PDFs and keeps workspace files across navigation', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/pdf/merge/');
  await page.getByTestId('workspace-input').setInputFiles([
    { name: 'a.pdf', mimeType: 'application/pdf', buffer: await makePdf(2, 'A') },
    { name: 'b.pdf', mimeType: 'application/pdf', buffer: await makePdf(3, 'B') },
  ]);
  await expect(page.getByText('3 pages')).toBeVisible();

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Merge 2 PDFs' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('merged.pdf');
  const info = await readPdfInfo(await downloadBytes(download));
  expect(info.pageCount).toBe(5);

  // Navigate to Rotate PDF via a client link and verify loaded files persist in PdfWorkspaceProvider.
  await page.getByRole('link', { name: /Rotate PDF/ }).click();
  await expect(page).toHaveURL(/\/pdf\/rotate\/$/);
  await expect(page.getByTestId('workspace-files')).toContainText('a.pdf');
  await expect(page.getByTestId('workspace-files')).toContainText('b.pdf');
  expect(errors).toEqual([]);
});

test('rotate flow: rotates page 1 by 90 degrees and downloads updated PDF', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/pdf/rotate/');
  await page.getByTestId('workspace-input').setInputFiles({
    name: 'slides.pdf',
    mimeType: 'application/pdf',
    buffer: await makePdf(2, 'Slide'),
  });
  await expect(page.getByTestId('page-grid')).toBeVisible();
  await page.getByRole('button', { name: 'Rotate page 1 right' }).click();

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download rotated PDF' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('slides-rotated.pdf');
  const info = await readPdfInfo(await downloadBytes(download));
  expect(info.pageCount).toBe(2);
  expect(info.rotations).toEqual([90, 0]);
  expect(errors).toEqual([]);
});

test('encrypt and decrypt round trip in browser with qpdf-wasm', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/pdf/encrypt/');
  await page.getByTestId('workspace-input').setInputFiles({
    name: 'secret.pdf',
    mimeType: 'application/pdf',
    buffer: await makePdf(2, 'Secret'),
  });
  await expect(page.getByText('2 pages')).toBeVisible();
  await page.getByLabel('Password to open the PDF').fill('open-123');
  await page.getByLabel('Confirm password').fill('open-123');

  await page.getByRole('button', { name: 'Protect PDF' }).click();
  const encDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download protected PDF' }).click();
  const encDownload = await encDownloadPromise;
  const encBytes = await downloadBytes(encDownload);
  expect(encBytes.toString('latin1')).toContain('/Encrypt');

  // Unlock the encrypted bytes on the Decrypt page.
  await page.goto('/pdf/decrypt/');
  await page.getByTestId('workspace-input').setInputFiles({
    name: 'secret-protected.pdf',
    mimeType: 'application/pdf',
    buffer: encBytes,
  });
  await page.getByLabel('Password', { exact: true }).fill('open-123');
  await page.getByRole('button', { name: 'Unlock PDF' }).click();
  const decDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download unlocked PDF' }).click();
  const decDownload = await decDownloadPromise;
  const decBytes = await downloadBytes(decDownload);
  const info = await readPdfInfo(decBytes);
  expect(info.pageCount).toBe(2);
  expect(errors).toEqual([]);
});

test('invoice flow: edits fields, computes GST total, exports JSON and persists in localStorage', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.goto('/invoice/');
  await page.locator('#f-name').fill('Acme Studio');
  await page.locator('#t-name').fill('Northwind Traders');
  await page.getByLabel('Item 1 description').fill('Design sprint');
  await page.locator('input[id^="item-qty-"]').first().fill('2');
  await page.locator('input[id^="item-rate-"]').first().fill('500');

  // 2 * 500 = 1000 + 18% GST = 1180.00 INR
  await expect(page.getByText('Grand total:')).toContainText('1,180.00');
  await expect(page.locator('.invoice-sheet')).toContainText('Acme Studio');
  await expect(page.locator('.invoice-sheet')).toContainText('Northwind Traders');

  const jsonDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  const jsonDownload = await jsonDownloadPromise;
  const exported = JSON.parse((await downloadBytes(jsonDownload)).toString('utf8')) as {
    from: { name: string };
    to: { name: string };
    items: { description: string; qty: number; rate: number }[];
  };
  expect(exported.from.name).toBe('Acme Studio');
  expect(exported.to.name).toBe('Northwind Traders');
  expect(exported.items[0]?.description).toBe('Design sprint');

  // Reload and verify localStorage persistence.
  await page.reload();
  await expect(page.locator('#f-name')).toHaveValue('Acme Studio');
  await expect(page.getByText('Grand total:')).toContainText('1,180.00');
  expect(errors).toEqual([]);
});

test('resume flow: loads sample and renders ATS preview', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/resume/');
  // "Load sample" asks before replacing the draft; accept the native confirm dialog.
  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Load sample' }).click();
  await expect(page.locator('#resume-print-root')).toContainText('Experience');
  expect(errors).toEqual([]);
});

test('watermark flow: adds page numbers and a watermark', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/pdf/watermark/');
  await page.getByTestId('workspace-input').setInputFiles({
    name: 'report.pdf',
    mimeType: 'application/pdf',
    buffer: await makePdf(3, 'Report'),
  });
  await expect(page.getByText('3 pages')).toBeVisible();
  await page.getByLabel('Watermark text (leave empty for none)').fill('DRAFT');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download stamped PDF' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('report-stamped.pdf');
  const info = await readPdfInfo(await downloadBytes(download));
  expect(info.pageCount).toBe(3);
  expect(errors).toEqual([]);
});

test('sign flow: types a signature onto the last page', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/pdf/sign/');
  await page.getByTestId('workspace-input').setInputFiles({
    name: 'contract.pdf',
    mimeType: 'application/pdf',
    buffer: await makePdf(2, 'Contract'),
  });
  await expect(page.getByText('2 pages')).toBeVisible();
  await page.getByRole('button', { name: 'Type', exact: true }).click();
  await page.getByLabel('Your name as signature').fill('Ada Lovelace');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download signed PDF' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('contract-signed.pdf');
  expect(errors).toEqual([]);
});

test('invoice flow: validates GSTIN, fills HSN rate and shows a UPI QR', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/invoice/');
  await page.locator('#f-gstin').fill('27AAPFU0939F1ZV');
  await expect(page.locator('#f-gstin-hint')).toHaveText('Valid: Maharashtra');
  await page.locator('input[id^="item-hsn-"]').first().fill('996511');
  await expect(page.locator('input[id^="item-tax-"]').first()).toHaveValue('5');
  await page.locator('#upi-id').fill('acme@okhdfcbank');
  await expect(page.getByTestId('upi-qr')).toBeVisible();
  await expect(page.locator('.invoice-sheet')).toContainText('HSN/SAC');
  expect(errors).toEqual([]);
});
