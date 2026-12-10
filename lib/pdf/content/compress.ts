import type { PdfToolDef } from '../registry';

const tool: PdfToolDef = {
  slug: 'compress',
  name: 'Compress PDF',
  shortName: 'Compress',
  group: 'optimize',
  tagline: 'Shrink PDF size with lossless cleanup or strong image re-compression.',
  description:
    'Reduce PDF file size directly in your browser. Choose lossless object-stream optimization to keep crisp text, or strong compression for heavy scanned PDFs.',
  icon: 'minimize',
  badge: '2 modes',
  howToTitle: 'How to compress a PDF without uploading it',
  steps: [
    {
      title: 'Select the PDF you want to shrink',
      text: 'Drop or choose a PDF document. Its original file size and page count are read locally in your browser.',
    },
    {
      title: 'Choose lossless or strong compression',
      text: 'Use Lossless optimize to rewrite object streams and strip metadata while keeping text selectable. Use Strong (scanned PDFs) to re-encode pages as compact JPEG images.',
    },
    {
      title: 'Compare sizes and download',
      text: 'Run Compress PDF to see the exact before and after size and percentage saved, then save the compressed file to your device.',
    },
  ],
  faqs: [
    {
      question: 'When should I use Lossless vs Strong compression?',
      answer:
        'Use Lossless optimize for text-heavy PDFs, forms, and invoices where you want searchable text and crisp vectors. Use Strong compression for large scanned PDFs or photo decks where embedded images dominate the file size.',
    },
    {
      question: 'Why did Lossless mode only save a small percentage on my scan?',
      answer:
        'Scanned PDFs are mostly already-compressed page images, so lossless structural cleanup cannot shrink them much. Switch to Strong compression and adjust the quality preset for major size reductions.',
    },
    {
      question: 'Does removing metadata break my document?',
      answer:
        'No. Stripping metadata only clears optional fields like Title, Author, Subject, Keywords, and Creator while leaving visible page content untouched.',
    },
    {
      question: 'What if the compressed file is larger than the original?',
      answer:
        'Already-optimized PDFs can occasionally grow slightly when rewritten. The result card always shows the exact byte difference so you never save a larger file by accident.',
    },
  ],
};

export default tool;
