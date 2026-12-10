import type { PdfToolDef } from '../registry';

const tool: PdfToolDef = {
  slug: 'ocr-fields',
  name: 'Scanned PDF to fields (OCR)',
  shortName: 'OCR to fields',
  group: 'extract',
  tagline: 'Read scanned PDFs with OCR and pull out GSTIN, PAN, IFSC, dates and amounts.',
  description:
    'Read a scanned PDF with on-device OCR and extract GSTIN, PAN, IFSC, dates, amounts, emails and UPI IDs. Export CSV. Runs in your browser, nothing is uploaded.',
  icon: 'scan',
  badge: 'On-device OCR',
  howToTitle: 'How to turn a scanned PDF into fields',
  steps: [
    {
      title: 'Add your scan',
      text: 'Choose a scanned PDF such as an invoice, bill or bank letter.',
    },
    {
      title: 'Run OCR',
      text: 'Select Run OCR. The text engine (about 7 MB) downloads once and is then cached on your device.',
    },
    {
      title: 'Copy the fields',
      text: 'Review the detected fields, copy them or download a CSV file.',
    },
  ],
  faqs: [
    {
      question: 'Does OCR send my document anywhere?',
      answer:
        'No. Tesseract OCR runs inside your browser. The engine files come from this site, not a third party.',
    },
    {
      question: 'Which fields are detected?',
      answer:
        'GSTIN (with checksum), PAN, IFSC, invoice numbers, dates, amounts, emails, UPI IDs, phone numbers and PIN codes.',
    },
    {
      question: 'Which languages are supported?',
      answer: 'English text is supported now.',
    },
  ],
};

export default tool;
