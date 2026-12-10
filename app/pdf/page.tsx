import { ShieldCheckIcon, WifiOffIcon, ZapIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ToolIcon } from '@/components/pdf/ToolIcon';
import { Breadcrumbs } from '@/components/shell/Breadcrumbs';
import { JsonLdScripts } from '@/components/shell/JsonLdScripts';
import { Badge } from '@/components/ui/badge';
import { PDF_GROUPS, PDF_TOOLS, pdfToolHref } from '@/lib/pdf/registry';
import { absoluteUrl, buildBreadcrumbJsonLd, buildFaqJsonLd, buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Free PDF tools that run in your browser',
  description:
    'Merge, split, rotate, compress, convert, protect and unlock PDF files for free. Every tool runs in your browser, so your files never leave your device.',
  pathname: '/pdf/',
});

const FAQS = [
  {
    question: 'Are these PDF tools really free?',
    answer: 'Yes. Every tool is free with no sign-up, no watermark and no daily limit.',
  },
  {
    question: 'Do my files get uploaded?',
    answer:
      'No. Every tool runs inside your browser with JavaScript and WebAssembly. Your PDFs and images never leave your device.',
  },
  {
    question: 'Do my files stay loaded when I switch tools?',
    answer:
      'Yes. Files you add stay in this browser tab while you move between PDF tools, so you can rotate, then reorder, then compress without adding them again.',
  },
  {
    question: 'Can I use the tools offline?',
    answer:
      'Yes. Oriz Documents is an installable web app. After your first visit, pages you have opened work without an internet connection.',
  },
];

const crumbs = [
  { label: 'Oriz', href: '/' },
  { label: 'PDF tools', href: '/pdf/' },
];

export default function PdfHubPage() {
  return (
    <>
      <JsonLdScripts
        items={[
          {
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: 'Oriz PDF tools',
            itemListElement: PDF_TOOLS.map((tool, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: tool.name,
              url: absoluteUrl(pdfToolHref(tool.slug)),
            })),
          },
          buildFaqJsonLd(FAQS),
          buildBreadcrumbJsonLd(crumbs),
        ]}
      />
      <Breadcrumbs items={crumbs} />
      <section className="space-y-4 py-6 text-center">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Free PDF tools, right in your browser
        </h1>
        <p className="mx-auto max-w-2xl text-lg text-muted-foreground">
          Merge, split, rotate, compress, convert and protect PDFs without uploading them anywhere.
        </p>
      </section>

      {PDF_GROUPS.map((group) => {
        const tools = PDF_TOOLS.filter((tool) => tool.group === group.id);
        if (tools.length === 0) return null;
        return (
          <section key={group.id} aria-labelledby={`group-${group.id}`} className="mt-10 space-y-4">
            <h2 id={`group-${group.id}`} className="text-xl font-semibold">
              {group.label}
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {tools.map((tool) => (
                <li key={tool.slug}>
                  <Link
                    href={pdfToolHref(tool.slug)}
                    className="flex h-full flex-col gap-3 rounded-xl border bg-card p-5 shadow-xs transition-colors hover:bg-muted"
                  >
                    <span className="flex items-center justify-between">
                      <span className="grid size-10 place-items-center rounded-lg bg-muted">
                        <ToolIcon icon={tool.icon} className="size-5" />
                      </span>
                      <Badge variant="secondary">{tool.badge}</Badge>
                    </span>
                    <span className="text-lg font-semibold">{tool.name}</span>
                    <span className="text-sm text-muted-foreground">{tool.tagline}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <section aria-labelledby="why-heading" className="mt-16 space-y-6">
        <h2 id="why-heading" className="text-2xl font-semibold">
          Why Oriz PDF
        </h2>
        <ul className="grid gap-4 sm:grid-cols-3">
          <li className="rounded-lg border p-4">
            <ShieldCheckIcon className="size-5" aria-hidden="true" />
            <h3 className="mt-2 font-semibold">Private by design</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Files are processed on your device. There is no server to upload to.
            </p>
          </li>
          <li className="rounded-lg border p-4">
            <ZapIcon className="size-5" aria-hidden="true" />
            <h3 className="mt-2 font-semibold">Fast</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              No upload and no queue. The PDF engine loads only when you use a tool.
            </p>
          </li>
          <li className="rounded-lg border p-4">
            <WifiOffIcon className="size-5" aria-hidden="true" />
            <h3 className="mt-2 font-semibold">Works offline</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Install it as an app. Pages you have opened keep working without a connection.
            </p>
          </li>
        </ul>
      </section>

      <section aria-labelledby="faq-heading" className="mt-16 space-y-4">
        <h2 id="faq-heading" className="text-2xl font-semibold">
          Frequently asked questions
        </h2>
        <div className="divide-y rounded-lg border">
          {FAQS.map((faq) => (
            <details key={faq.question} className="p-4">
              <summary className="cursor-pointer font-medium">{faq.question}</summary>
              <p className="mt-3 text-sm text-muted-foreground">{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
