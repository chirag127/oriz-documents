import type { PdfToolDef } from '../registry';

const tool: PdfToolDef = {
  slug: 'watermark',
  name: 'Page numbers and watermark',
  shortName: 'Numbers & watermark',
  group: 'edit',
  tagline: 'Add page numbers, a text watermark, or both, to every page.',
  description:
    'Add page numbers and a text watermark to a PDF in your browser. Choose position, format, size, color, angle and opacity, then download. No upload, no sign-up.',
  icon: 'stamp',
  badge: 'Batch',
  howToTitle: 'How to add page numbers and a watermark to a PDF',
  steps: [
    {
      title: 'Add your PDF',
      text: 'Choose a PDF file or drop it into the upload area.',
    },
    {
      title: 'Choose the stamps',
      text: 'Turn on page numbers and pick a format and position, and enter watermark text such as CONFIDENTIAL.',
    },
    {
      title: 'Download',
      text: 'Select Download stamped PDF to save the result.',
    },
  ],
  faqs: [
    {
      question: 'Can I skip the cover page?',
      answer: 'Yes. Turn on Skip first page and numbering starts on page 2.',
    },
    {
      question: 'Can I number only some pages?',
      answer: 'Yes. Enter a page range, for example 2-10.',
    },
    {
      question: 'Is my file uploaded?',
      answer: 'No. The PDF is changed inside your browser.',
    },
  ],
};

export default tool;
