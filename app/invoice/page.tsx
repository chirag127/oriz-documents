import type { Metadata } from 'next';
import { Studio } from '@/components/invoice/Studio';
import { Breadcrumbs } from '@/components/shell/Breadcrumbs';
import { JsonLdScripts } from '@/components/shell/JsonLdScripts';
import { Badge } from '@/components/ui/badge';
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildPageMetadata,
  buildWebAppJsonLd,
  type Crumb,
  type FaqItem,
} from '@/lib/seo';

const TITLE = 'Free GST invoice generator';
const DESCRIPTION =
  'Create GST-ready invoices with CGST, SGST, or IGST, 9 currencies, logo upload, amount in words, and clean print-to-PDF. Runs in your browser with no signup.';

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  pathname: '/invoice/',
});

const CRUMBS: readonly Crumb[] = [
  { label: 'Oriz', href: '/' },
  { label: 'Invoice generator', href: '/invoice/' },
];

const FAQS: readonly FaqItem[] = [
  {
    question: 'Does this invoice generator support Indian GST?',
    answer:
      'Yes. Switch between No tax, intra-state GST (splits tax evenly into CGST and SGST), and inter-state GST (IGST), with per-line tax percentages and Indian lakh/crore amount in words for INR.',
  },
  {
    question: 'Do my invoice details get uploaded anywhere?',
    answer:
      'No. Every calculation, logo preview, JSON export, and PDF print runs locally in your browser. Your draft autosaves only in this browser via localStorage.',
  },
  {
    question: 'How do I save the invoice as a PDF?',
    answer:
      'Click Print / Save PDF above the preview, then pick Save as PDF as the destination in your browser print dialog. Print rules hide the editor and output only the invoice sheet.',
  },
  {
    question: 'Can I save and reuse an invoice later?',
    answer:
      'Yes. Use Export JSON to download a backup of your invoice, including your business details and line items, and Import to reload it later on any device.',
  },
];

const HIGHLIGHTS = [
  'Auto totals + tax',
  'INR / GST + 8 currencies',
  'Print to PDF',
  'Autosaves locally',
] as const;

export default function InvoicePage() {
  return (
    <>
      <JsonLdScripts
        items={[
          buildWebAppJsonLd({
            name: TITLE,
            description: DESCRIPTION,
            pathname: '/invoice/',
            category: 'BusinessApplication',
          }),
          buildBreadcrumbJsonLd(CRUMBS),
          buildFaqJsonLd(FAQS),
        ]}
      />

      <Breadcrumbs items={CRUMBS} />

      <section className="no-print mb-8 space-y-3">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{TITLE}</h1>
        <p className="max-w-2xl text-base text-muted-foreground">
          Bill a client in seconds. Line items with live totals, GST-aware tax (CGST/SGST or IGST), 9
          currencies, your logo, and clean print-to-PDF with the grand total spelled out in words. Everything
          stays in your browser.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          {HIGHLIGHTS.map((item) => (
            <Badge key={item} variant="secondary">
              {item}
            </Badge>
          ))}
        </div>
      </section>

      <Studio />

      <section aria-labelledby="invoice-faq-heading" className="no-print mt-14 space-y-4">
        <h2 id="invoice-faq-heading" className="text-xl font-semibold tracking-tight">
          Frequently asked questions
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {FAQS.map((faq) => (
            <div key={faq.question} className="space-y-1.5 rounded-lg border bg-card p-4">
              <h3 className="text-sm font-semibold text-card-foreground">{faq.question}</h3>
              <p className="text-sm text-muted-foreground">{faq.answer}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
