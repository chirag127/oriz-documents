import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/shell/Breadcrumbs';
import { JsonLdScripts } from '@/components/shell/JsonLdScripts';
import { buildBreadcrumbJsonLd, buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Privacy policy',
  description:
    'How Oriz Documents handles your data: PDFs, invoices and resumes are processed in your browser and are never uploaded.',
  pathname: '/privacy/',
});

const crumbs = [
  { label: 'Oriz', href: '/' },
  { label: 'Privacy', href: '/privacy/' },
];

export default function PrivacyPage() {
  return (
    <>
      <JsonLdScripts items={[buildBreadcrumbJsonLd(crumbs)]} />
      <Breadcrumbs items={crumbs} />
      <article className="max-w-3xl space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">Privacy policy</h1>
        <p className="text-muted-foreground">Last updated: 10 December 2026.</p>

        <section className="space-y-2">
          <h2 className="text-xl font-semibold">Your files stay on your device</h2>
          <p>
            The PDF tools, the invoice generator and the resume builder run inside your browser. The files you
            add and the text you type are processed on your device. They are not uploaded to our servers.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-semibold">What is stored in your browser</h2>
          <p>
            The invoice generator and the resume builder save your drafts in your browser&apos;s local storage
            so they are there next time. PDF files are kept only in the open tab and are cleared when you
            close it. You can clear saved drafts at any time with the reset buttons or by clearing site data.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-semibold">Optional AI drafting</h2>
          <p>
            Some features can draft text with AI when you press an AI button. You are asked once per device
            before any AI call. Only the text needed for that request is sent, to the AI service chosen in
            Settings (or to an on-device model). Files are never sent. OCR runs on your device. The tools work
            fully without AI.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-semibold">Offline app</h2>
          <p>
            When you install the app, a service worker caches the pages and scripts so they work offline. The
            cache holds only the app itself, not your files.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-semibold">Contact</h2>
          <p>
            Questions about privacy can be raised on the project&apos;s{' '}
            <a className="underline" href="https://github.com/chirag127/oriz-documents/issues">
              GitHub issues page
            </a>
            .
          </p>
        </section>
      </article>
    </>
  );
}
