import type { MetadataRoute } from 'next';
import { PDF_TOOLS, pdfToolHref } from '@/lib/pdf/registry';
import { absoluteUrl } from '@/lib/seo';

export const dynamic = 'force-static';

const PATHS: readonly string[] = [
  '/',
  '/pdf/',
  ...PDF_TOOLS.map((tool) => pdfToolHref(tool.slug)),
  '/invoice/',
  '/resume/',
  '/privacy/',
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return PATHS.map((path) => ({ url: absoluteUrl(path), lastModified }));
}
