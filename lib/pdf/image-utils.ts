// Image sizing and page placement helpers (pure, runs in Node and browser).
import { baseName } from './pdf-utils';

export type ImageFormat = 'jpeg' | 'png' | 'webp';

export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Placement extends Size {
  readonly x: number;
  readonly y: number;
}

/** Centers an image inside a page with an even margin, scaling down to fit while keeping aspect ratio. */
export function placeOnPage(imageWidth: number, imageHeight: number, page: Size, margin: number): Placement {
  if (imageWidth <= 0 || imageHeight <= 0) {
    return { x: margin, y: margin, width: 0, height: 0 };
  }
  const boxWidth = Math.max(1, page.width - margin * 2);
  const boxHeight = Math.max(1, page.height - margin * 2);
  const scale = Math.min(boxWidth / imageWidth, boxHeight / imageHeight);
  const width = imageWidth * scale;
  const height = imageHeight * scale;
  return {
    x: (page.width - width) / 2,
    y: (page.height - height) / 2,
    width,
    height,
  };
}

/** Converts millimetres to PDF points (1/72 inch, ISO 32000-1). */
export function mmToPoints(mm: number): number {
  return (mm / 25.4) * 72;
}

export const A4_PORTRAIT: Size = { width: mmToPoints(210), height: mmToPoints(297) };
export const A4_LANDSCAPE: Size = { width: A4_PORTRAIT.height, height: A4_PORTRAIT.width };
export const LETTER_PORTRAIT: Size = { width: 612, height: 792 };

export function mimeFor(format: ImageFormat): string {
  return `image/${format}`;
}

export function extensionFor(mime: string): string {
  switch (mime) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    default:
      return 'img';
  }
}

export function outputImageName(sourceName: string, suffix: string, extension: string): string {
  return `${baseName(sourceName)}-${suffix}.${extension}`;
}
