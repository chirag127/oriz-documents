import type { PdfToolDef } from '../registry';

const tool: PdfToolDef = {
  slug: 'extract-pages',
  name: 'Extract PDF pages',
  shortName: 'Extract pages',
  group: 'organize',
  tagline: 'Save chosen pages of a PDF as a new, smaller PDF.',
  description:
    'Extract pages from a PDF in your browser. Click thumbnails or type page ranges, keep your order, and download a new PDF with only those pages. No upload.',
  icon: 'file-output',
  badge: 'Client-side',
  howToTitle: 'How to extract pages from a PDF in your browser',
  steps: [
    {
      title: 'Add your PDF',
      text: 'Choose a PDF file or drop it into the upload area. A thumbnail of each page appears.',
    },
    {
      title: 'Pick the pages',
      text: 'Click the thumbnails of the pages you want, or type pages and ranges such as 1-3, 8. Typed ranges keep your order.',
    },
    {
      title: 'Download the new PDF',
      text: 'Select Download PDF to save a file with only the chosen pages, or apply it to the workspace.',
    },
  ],
  faqs: [
    {
      question: 'Are my files uploaded when I extract pages?',
      answer: 'No. The new PDF is built inside your browser. Nothing is sent to a server.',
    },
    {
      question: 'What is the difference between extract and split?',
      answer:
        'Extract makes one new PDF from the pages you pick. Split makes several files, one for each range or group.',
    },
    {
      question: 'Is the original PDF changed?',
      answer:
        'No. Your original file stays as it is. Only the downloaded copy, or the workspace copy if you apply it, changes.',
    },
  ],
};

export default tool;
