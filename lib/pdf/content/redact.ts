import type { PdfToolDef } from '../registry';

const tool: PdfToolDef = {
  slug: 'redact',
  name: 'Redact PDF',
  shortName: 'Redact',
  group: 'edit',
  tagline: 'Black out text permanently: search words, emails, PAN or phone numbers.',
  description:
    'Redact a PDF in your browser. Find words, emails, PAN, GSTIN or phone numbers, black them out permanently and remove metadata. Your file is never uploaded.',
  icon: 'redact',
  badge: 'Permanent',
  howToTitle: 'How to redact a PDF in your browser',
  steps: [
    {
      title: 'Add your PDF',
      text: 'Choose a PDF file. It stays on your device.',
    },
    {
      title: 'Find what to hide',
      text: 'Search for a word or use a preset such as email, phone, PAN or GSTIN. Review the matches.',
    },
    {
      title: 'Apply redactions',
      text: 'Select Download redacted PDF. Redacted pages are rebuilt as images so the hidden text cannot be copied back.',
    },
  ],
  faqs: [
    {
      question: 'Is the redaction permanent?',
      answer:
        'Yes. Pages with redactions are rendered to an image with black boxes burned in, so the original text is removed, not just covered.',
    },
    {
      question: 'Do other pages change?',
      answer: 'No. Pages without redactions are copied unchanged and keep selectable text.',
    },
    {
      question: 'Does it work on scanned PDFs?',
      answer: 'Search needs a text layer. Use Scanned PDF to fields (OCR) first to read scanned pages.',
    },
  ],
};

export default tool;
