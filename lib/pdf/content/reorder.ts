import type { PdfToolDef } from '../registry';

const tool: PdfToolDef = {
  slug: 'reorder',
  name: 'Reorder PDF pages',
  shortName: 'Reorder',
  group: 'organize',
  tagline: 'Change the order of pages in a PDF and save a new copy.',
  description:
    'Reorder PDF pages in your browser. Move pages left or right, reverse the order in one click, preview the thumbnails, and download the new PDF with no upload.',
  icon: 'reorder',
  badge: 'Client-side',
  howToTitle: 'How to reorder PDF pages in your browser',
  steps: [
    {
      title: 'Add your PDF',
      text: 'Choose a PDF file or drop it into the upload area. A thumbnail of each page appears in a grid.',
    },
    {
      title: 'Move the pages',
      text: 'Use Move left and Move right under each page to place it where you want, or select Reverse order.',
    },
    {
      title: 'Download the new order',
      text: 'Select Download reordered PDF to save the file, or apply the new order to the workspace for more edits.',
    },
  ],
  faqs: [
    {
      question: 'Are my files uploaded when I reorder pages?',
      answer: 'No. The pages are copied into a new PDF inside your browser. Nothing is sent to a server.',
    },
    {
      question: 'Does reordering keep text searchable?',
      answer:
        'Yes. Pages are copied as they are, so text, images, links and page sizes stay the same. Only the order changes.',
    },
    {
      question: 'Can I undo my changes?',
      answer:
        'Yes. Select Reset order at any time to go back to the original page order before you download.',
    },
  ],
};

export default tool;
