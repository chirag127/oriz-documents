import type { Metadata } from 'next';
import { Builder } from '@/components/resume/Builder';
import { Breadcrumbs } from '@/components/shell/Breadcrumbs';
import { JsonLdScripts } from '@/components/shell/JsonLdScripts';
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildPageMetadata,
  buildWebAppJsonLd,
  type FaqItem,
} from '@/lib/seo';

const TITLE = 'Free ATS resume builder';
const DESCRIPTION =
  'Build an ATS-friendly resume in your browser. Four clean templates, live preview, PDF download, JSON import and export, and a job-description keyword check. No sign-up and no upload.';

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  pathname: '/resume/',
});

const crumbs = [
  { label: 'Oriz', href: '/' },
  { label: 'Resume builder', href: '/resume/' },
];

const FAQS: readonly FaqItem[] = [
  {
    question: 'Is this resume builder free?',
    answer: 'Yes. It is free with no sign-up, no watermark and no limit on downloads.',
  },
  {
    question: 'Is my resume uploaded anywhere?',
    answer:
      'No. Your resume is saved only in this browser with localStorage. Nothing is sent to a server unless you use an optional AI action.',
  },
  {
    question: 'Are the templates ATS-friendly?',
    answer:
      'Yes. Every template uses real text in a single reading order, standard section headings and plain bullet lists, so applicant tracking systems can read it.',
  },
  {
    question: 'How do I download my resume as a PDF?',
    answer:
      'Select Download PDF, then choose Save as PDF in the print dialog. Only the resume sheet is printed.',
  },
  {
    question: 'What does the job-match check do?',
    answer:
      'Paste a job description and the builder lists which of its keywords already appear in your resume and which are missing. The check runs offline in your browser.',
  },
  {
    question: 'Can I move my resume to another device?',
    answer:
      'Yes. Use Export JSON to save a file, then Import JSON on the other device to continue where you left off.',
  },
];

export default function ResumePage() {
  return (
    <>
      <JsonLdScripts
        items={[
          buildWebAppJsonLd({
            name: 'Resume builder',
            description: DESCRIPTION,
            pathname: '/resume/',
            category: 'BusinessApplication',
          }),
          buildBreadcrumbJsonLd(crumbs),
          buildFaqJsonLd(FAQS),
        ]}
      />
      <Breadcrumbs items={crumbs} />
      <section className="no-print space-y-3 py-4">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Free ATS resume builder</h1>
        <p className="max-w-3xl text-lg text-muted-foreground">
          Fill in the form, watch your resume update live, and print it straight to PDF. Four ATS-clean
          templates, autosave in your browser, and JSON import and export. No upload and no sign-up.
        </p>
      </section>

      <Builder />

      <section aria-labelledby="resume-faq-heading" className="no-print mt-16 space-y-4">
        <h2 id="resume-faq-heading" className="text-2xl font-semibold">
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
