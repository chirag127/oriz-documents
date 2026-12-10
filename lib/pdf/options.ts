// Pure option helpers for the tools: split modes, compression presets, file naming.
import { parsePageRanges, type RangeResult, splitEveryN, splitEveryPage } from './pdf-utils';

export type SplitMode = 'ranges' | 'every' | 'chunks';

export function buildSplitGroups(
  mode: SplitMode,
  pageCount: number,
  rangeText: string,
  chunkSize: number,
): RangeResult {
  if (!Number.isInteger(pageCount) || pageCount < 1) {
    return { ok: false, error: 'The PDF has no pages.' };
  }
  if (mode === 'ranges') return parsePageRanges(rangeText, pageCount);
  if (mode === 'every') return { ok: true, groups: splitEveryPage(pageCount) };
  if (!Number.isInteger(chunkSize) || chunkSize < 1) {
    return { ok: false, error: 'Enter a whole number of pages per file, such as 2.' };
  }
  return { ok: true, groups: splitEveryN(pageCount, chunkSize) };
}

export type CompressPresetKey = 'smallest' | 'balanced' | 'sharp';

export interface CompressPreset {
  readonly label: string;
  readonly scale: number;
  readonly quality: number;
}

/** Strong-mode presets. Scale 1 is 72 DPI; 1.5 is 108 DPI. */
export const COMPRESS_PRESETS: Readonly<Record<CompressPresetKey, CompressPreset>> = {
  smallest: { label: 'Smallest file (72 DPI, JPEG 50%)', scale: 1, quality: 0.5 },
  balanced: { label: 'Balanced (90 DPI, JPEG 65%)', scale: 1.25, quality: 0.65 },
  sharp: { label: 'Sharper (108 DPI, JPEG 80%)', scale: 1.5, quality: 0.8 },
};

/** Removes characters that are not allowed in file names and trims a trailing .pdf. */
export function sanitizeFileStem(input: string, fallback: string): string {
  const printable = Array.from(input)
    .filter((char) => char.charCodeAt(0) >= 32)
    .join('');
  const cleaned = printable
    .trim()
    .replace(/\.pdf$/i, '')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s-]+|[.\s-]+$/g, '')
    .slice(0, 120);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function isPdfFile(file: { readonly name: string; readonly type: string }): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
}

export function isImageFile(file: { readonly name: string; readonly type: string }): boolean {
  return file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name);
}

export function pluralize(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}
