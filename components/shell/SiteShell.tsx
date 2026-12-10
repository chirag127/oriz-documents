// Server component: builds the sidebar nav from the PDF registry at build time, so the tool copy in
// lib/pdf/content/ never ships to the browser. The header, sidebar, drawer and footer come from
// @chirag127/layout (oriz-kit). Nothing in the shell is sticky.
import type { NavGroup, SiteNav } from '@chirag127/layout';
import type { ReactNode } from 'react';
import { PDF_GROUPS, PDF_TOOLS, type PdfToolGroup, pdfToolHref } from '@/lib/pdf/registry';
import { DocsShell } from './DocsShell';

const GROUP_TITLES: Record<PdfToolGroup, string> = {
  organize: 'Organize PDF',
  edit: 'Edit and sign PDF',
  optimize: 'Optimize PDF',
  convert: 'Convert PDF',
  extract: 'Extract from PDF',
  security: 'PDF security',
};

const groups: NavGroup[] = PDF_GROUPS.map((group, index) => ({
  title: GROUP_TITLES[group.id],
  defaultOpen: index === 0,
  items: PDF_TOOLS.filter((tool) => tool.group === group.id).map((tool) => ({
    title: tool.shortName,
    href: pdfToolHref(tool.slug),
  })),
}));

const NAV: SiteNav = {
  label: 'Document tools',
  items: [
    { title: 'Home', href: '/' },
    { title: 'All PDF tools', href: '/pdf/' },
  ],
  groups,
  bottomItems: [
    { title: 'Invoice generator', href: '/invoice/' },
    { title: 'Resume builder', href: '/resume/' },
    { title: 'Privacy', href: '/privacy/' },
  ],
};

const BRAND_ICON = (
  <span
    className="grid size-7 place-items-center rounded-md bg-primary text-xs font-bold text-primary-foreground"
    aria-hidden="true"
  >
    DOC
  </span>
);

interface SiteShellProps {
  readonly children: ReactNode;
}

export function SiteShell({ children }: SiteShellProps) {
  const year = new Date().getFullYear();
  return (
    <DocsShell
      nav={NAV}
      brandIcon={BRAND_ICON}
      footer={{
        brandName: 'Oriz Documents',
        tagline:
          'Free PDF tools, invoice generator, and ATS resume builder that run in your browser. Files stay on your device.',
        columns: [
          {
            title: 'Document apps',
            items: [
              { title: 'PDF tools', href: '/pdf/' },
              { title: 'Invoice generator', href: '/invoice/' },
              { title: 'Resume builder', href: '/resume/' },
            ],
          },
          {
            title: 'More',
            items: [
              { title: 'Privacy policy', href: '/privacy/' },
              { title: 'Oriz home', href: 'https://oriz.in/' },
              { title: 'Source code (MIT)', href: 'https://github.com/chirag127/oriz-documents' },
            ],
          },
        ],
        bottom: `© ${year} Oriz by Chirag Singhal. Powered by PDF.js (Apache-2.0), pdf-lib (MIT), and qpdf-wasm (ISC).`,
      }}
    >
      {children}
    </DocsShell>
  );
}
