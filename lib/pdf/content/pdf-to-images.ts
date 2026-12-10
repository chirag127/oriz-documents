import type { PdfToolDef } from '../registry';

const tool: PdfToolDef = {
  slug: 'pdf-to-images',
  name: 'PDF to Images',
  shortName: 'PDF to Images',
  group: 'convert',
  tagline: 'Render PDF pages to PNG, JPEG, or WebP images at up to 2x scale.',
  description:
    'Convert every page or selected ranges of a PDF into high-resolution PNG, JPEG, or WebP images in your browser. Preview thumbnails and download individually or as a ZIP.',
  icon: 'image',
  badge: 'PNG / JPG / WebP',
  howToTitle: 'How to convert a PDF to images',
  steps: [
    {
      title: 'Open your PDF file',
      text: 'Select or drag a PDF into the tool. The page count is detected automatically on your device.',
    },
    {
      title: 'Pick image format, scale, and pages',
      text: 'Choose PNG for sharp diagrams and text, or JPEG and WebP for smaller photo files. Pick 1x, 1.5x, or 2x scale and optionally enter specific pages such as 1-3, 5.',
    },
    {
      title: 'Render and save images',
      text: 'Select Convert to images. Preview every rendered page, download single images, or grab the whole set in one ZIP archive.',
    },
  ],
  faqs: [
    {
      question: 'Which format should I choose: PNG, JPEG, or WebP?',
      answer:
        'Pick PNG for screenshots, charts, slides, and sharp text. Pick JPEG for maximum compatibility with smaller file sizes, or WebP for the smallest modern web images.',
    },
    {
      question: 'What resolution does 2x scale produce?',
      answer:
        'Standard PDF points render at 72 DPI at 1x scale. Choosing 1.5x renders at 108 DPI for clean screen reading, and 2x renders at 144 DPI for sharp zoom and sharing.',
    },
    {
      question: 'Can I convert only specific pages instead of the whole PDF?',
      answer:
        'Yes. Enter ranges like "1, 4-6" in the Pages to convert field, or leave it blank to render every page.',
    },
    {
      question: 'Does PDF to Images send pages to an external renderer?',
      answer:
        'No. Pages are drawn onto an HTML canvas in your own browser using Mozilla PDF.js (Apache-2.0).',
    },
  ],
};

export default tool;
