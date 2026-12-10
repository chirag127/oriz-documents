// Server component: the static frame of every PDF tool page (h1, how-to, FAQ, related tools, JSON-LD).
// The interactive tool is passed as children (a client component).
import { ArrowRightIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Breadcrumbs } from '@/components/shell/Breadcrumbs';
import { JsonLdScripts } from '@/components/shell/JsonLdScripts';
import { getPdfTool, getRelatedTools, type PdfToolSlug, pdfToolHref } from '@/lib/pdf/registry';
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildHowToJsonLd,
  buildPageMetadata,
  buildWebAppJsonLd,
} from '@/lib/seo';

export function pdfToolMetadata(slug: PdfToolSlug): Metadata {
  const tool = getPdfTool(slug);
  return buildPageMetadata({
    title: `${tool.name} online free, no upload`,
    description: tool.description,
    pathname: pdfToolHref(slug),
  });
}

interface PdfToolPageProps {
  readonly slug: PdfToolSlug;
  readonly children: ReactNode;
}

export function PdfToolPage({ slug, children }: PdfToolPageProps) {
  const tool = getPdfTool(slug);
  const pathname = pdfToolHref(slug);
  const related = getRelatedTools(slug);
  const crumbs = [
    { label: 'Oriz', href: '/' },
    { label: 'PDF tools', href: '/pdf/' },
    { label: tool.name, href: pathname },
  ];
  const jsonLd = [
    buildWebAppJsonLd({ name: tool.name, description: tool.description, pathname }),
    buildHowToJsonLd({
      name: tool.howToTitle,
      description: tool.description,
      toolName: tool.name,
      pathname,
      steps: tool.steps,
    }),
    buildFaqJsonLd(tool.faqs),
    buildBreadcrumbJsonLd(crumbs),
  ];

  return (
    <>
      <JsonLdScripts items={jsonLd} />
      <Breadcrumbs items={crumbs} />
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{tool.name}</h1>
        <p className="text-lg text-muted-foreground">{tool.tagline}</p>
      </div>

      <section
        aria-label={`${tool.name} tool`}
        className="mt-6 rounded-xl border bg-card p-4 shadow-xs sm:p-6"
      >
        {children}
      </section>

      <section aria-labelledby="how-to" className="mt-12 space-y-4">
        <h2 id="how-to" className="text-2xl font-semibold">
          {tool.howToTitle}
        </h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {tool.steps.map((step, index) => (
            <li key={step.title} className="rounded-lg border p-4">
              <p className="text-sm font-medium text-muted-foreground">Step {index + 1}</p>
              <h3 className="mt-1 font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="faq" className="mt-12 space-y-4">
        <h2 id="faq" className="text-2xl font-semibold">
          Frequently asked questions
        </h2>
        <div className="divide-y rounded-lg border">
          {tool.faqs.map((faq) => (
            <details key={faq.question} className="group p-4">
              <summary className="cursor-pointer list-none font-medium [&::-webkit-details-marker]:hidden">
                <span className="flex items-center justify-between gap-4">
                  {faq.question}
                  <span
                    aria-hidden="true"
                    className="text-muted-foreground transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </span>
              </summary>
              <p className="mt-3 text-sm text-muted-foreground">{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section aria-labelledby="related" className="mt-12 space-y-4">
        <h2 id="related" className="text-2xl font-semibold">
          Related PDF tools
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {related.map((item) => (
            <li key={item.slug}>
              <Link
                href={pdfToolHref(item.slug)}
                className="group flex h-full flex-col gap-1 rounded-lg border p-4 transition-colors hover:bg-muted"
              >
                <span className="flex items-center justify-between font-semibold">
                  {item.name}
                  <ArrowRightIcon
                    className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
                <span className="text-sm text-muted-foreground">{item.tagline}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
