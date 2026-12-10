import type { PdfToolDef } from '../registry';

const tool: PdfToolDef = {
  slug: 'delete-pages',
  name: 'Delete PDF pages',
  shortName: 'Delete pages',
  group: 'organize',
  tagline: 'Remove pages you do not need from a PDF.',
  description:
    'Delete pages from a PDF in your browser. Click thumbnails or type page ranges, check how many pages remain, and download the smaller PDF without any upload.',
  icon: 'trash',
  badge: 'Client-side',
  howToTitle: 'How to delete pages from a PDF in your browser',
  steps: [
    {
      title: 'Add your PDF',
      text: 'Choose a PDF file or drop it into the upload area. Page thumbnails appear in a grid.',
    },
    {
      title: 'Mark the pages to delete',
      text: 'Click the thumbnails of the pages you want to remove, or type pages and ranges such as 2, 5-7.',
    },
    {
      title: 'Download the result',
      text: 'Check the count of kept pages, then select Download PDF. You can also apply the change to the workspace.',
    },
  ],
  faqs: [
    {
      question: 'Is my PDF uploaded when I delete pages?',
      answer: 'No. The pages are removed inside your browser tab. Your file never leaves your device.',
    },
    {
      question: 'Can I delete every page?',
      answer: 'No. A PDF needs at least one page, so the tool asks you to keep at least one page.',
    },
    {
      question: 'Does deleting pages change the other pages?',
      answer: 'No. The pages you keep stay exactly as they were, with the same text, images and quality.',
    },
  ],
};

export default tool;
