// PDF tool registry. Each tool's copy (steps, FAQ) lives in lib/pdf/content/<slug>.ts.
import type { FaqItem, HowToStep } from '@/lib/seo';
import compress from './content/compress';
import decrypt from './content/decrypt';
import deletePages from './content/delete-pages';
import encrypt from './content/encrypt';
import extractImages from './content/extract-images';
import extractPages from './content/extract-pages';
import extractText from './content/extract-text';
import fillForms from './content/fill-forms';
import imagesToPdf from './content/images-to-pdf';
import merge from './content/merge';
import ocrFields from './content/ocr-fields';
import pdfToImages from './content/pdf-to-images';
import redact from './content/redact';
import reorder from './content/reorder';
import rotate from './content/rotate';
import sign from './content/sign';
import split from './content/split';
import summarize from './content/summarize';
import watermark from './content/watermark';

export type PdfToolSlug =
  | 'merge'
  | 'split'
  | 'compress'
  | 'pdf-to-images'
  | 'images-to-pdf'
  | 'rotate'
  | 'reorder'
  | 'delete-pages'
  | 'extract-pages'
  | 'extract-text'
  | 'extract-images'
  | 'sign'
  | 'fill-forms'
  | 'redact'
  | 'watermark'
  | 'ocr-fields'
  | 'summarize'
  | 'encrypt'
  | 'decrypt';

export type PdfToolGroup = 'organize' | 'edit' | 'optimize' | 'convert' | 'extract' | 'security';

export type PdfToolIcon =
  | 'layers'
  | 'scissors'
  | 'minimize'
  | 'image'
  | 'file-plus'
  | 'rotate'
  | 'reorder'
  | 'trash'
  | 'file-output'
  | 'file-text'
  | 'images'
  | 'lock'
  | 'unlock'
  | 'signature'
  | 'form'
  | 'redact'
  | 'stamp'
  | 'scan'
  | 'sparkles';

export interface PdfToolDef {
  readonly slug: PdfToolSlug;
  readonly name: string;
  readonly shortName: string;
  readonly group: PdfToolGroup;
  readonly tagline: string;
  /** 140-160 characters, used for meta description and store listing. */
  readonly description: string;
  readonly icon: PdfToolIcon;
  readonly badge: string;
  readonly howToTitle: string;
  readonly steps: readonly HowToStep[];
  readonly faqs: readonly FaqItem[];
}

export const PDF_GROUPS: readonly { readonly id: PdfToolGroup; readonly label: string }[] = [
  { id: 'organize', label: 'Organize pages' },
  { id: 'edit', label: 'Edit and sign' },
  { id: 'optimize', label: 'Optimize' },
  { id: 'convert', label: 'Convert' },
  { id: 'extract', label: 'Extract and read' },
  { id: 'security', label: 'Security' },
];

export const PDF_TOOLS: readonly PdfToolDef[] = [
  merge,
  split,
  rotate,
  reorder,
  deletePages,
  extractPages,
  sign,
  fillForms,
  redact,
  watermark,
  compress,
  pdfToImages,
  imagesToPdf,
  extractText,
  extractImages,
  ocrFields,
  summarize,
  encrypt,
  decrypt,
];

export function pdfToolHref(slug: PdfToolSlug): string {
  return `/pdf/${slug}/`;
}

export function getPdfTool(slug: PdfToolSlug): PdfToolDef {
  const found = PDF_TOOLS.find((tool) => tool.slug === slug);
  if (!found) throw new Error(`Unknown PDF tool: ${slug}`);
  return found;
}

/** Same-group tools first, then the rest, at most six. */
export function getRelatedTools(slug: PdfToolSlug): readonly PdfToolDef[] {
  const current = getPdfTool(slug);
  const others = PDF_TOOLS.filter((tool) => tool.slug !== slug);
  const same = others.filter((tool) => tool.group === current.group);
  const rest = others.filter((tool) => tool.group !== current.group);
  return [...same, ...rest].slice(0, 6);
}
