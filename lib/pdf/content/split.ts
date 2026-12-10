import type { PdfToolDef } from '../registry';

const tool: PdfToolDef = {
  slug: 'split',
  name: 'Split PDF',
  shortName: 'Split',
  group: 'organize',
  tagline: 'Extract page ranges, split every page, or divide into equal chunks.',
  description:
    'Split a PDF into separate documents by custom page ranges, single pages, or fixed page chunks. Download individual PDFs or grab everything in one ZIP file.',
  icon: 'scissors',
  badge: 'ZIP supported',
  howToTitle: 'How to split a PDF into separate files',
  steps: [
    {
      title: 'Choose a PDF document',
      text: 'Pick or drop a PDF file. The tool reads its total page count immediately in your browser without uploading anything.',
    },
    {
      title: 'Pick a split mode',
      text: 'Choose Custom ranges (for example 1-3, 5, 8-), Every page (one file per page), or Every N pages to divide the file into equal sections.',
    },
    {
      title: 'Download individual files or a ZIP archive',
      text: 'Select Split PDF to generate the files locally, then download any part on its own or save all parts together in one ZIP download.',
    },
  ],
  faqs: [
    {
      question: 'How do custom page ranges work?',
      answer:
        'Separate output files with commas. For example, "1-3, 5, 8-" produces three PDFs: pages 1 to 3, page 5 alone, and page 8 through the final page.',
    },
    {
      question: 'Can I download all split PDFs at once?',
      answer:
        'Yes. When splitting creates two or more files, a Download all as ZIP button bundles every split PDF locally in your browser.',
    },
    {
      question: 'Does splitting lower image or text quality?',
      answer:
        'No. Pages are copied losslessly from the source document, keeping the original fonts, vector drawings, and embedded images unchanged.',
    },
    {
      question: 'Does Split PDF work offline?',
      answer:
        'Yes. Once you visit Oriz PDF, the Progressive Web App caches the page and core scripts so you can split files even without an internet connection.',
    },
  ],
};

export default tool;
