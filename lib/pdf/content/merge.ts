import type { PdfToolDef } from '../registry';

const tool: PdfToolDef = {
  slug: 'merge',
  name: 'Merge PDF',
  shortName: 'Merge',
  group: 'organize',
  tagline: 'Combine multiple PDF files into one document in any order.',
  description:
    'Merge two or more PDF files into a single PDF directly in your browser. Reorder files, check page counts, and download immediately with zero server uploads.',
  icon: 'layers',
  badge: 'Client-side',
  howToTitle: 'How to merge PDF files in your browser',
  steps: [
    {
      title: 'Add your PDF files',
      text: 'Select two or more PDF documents using the file picker or drag and drop them into the upload area. You can add files in multiple batches.',
    },
    {
      title: 'Arrange the file order',
      text: 'Use the Move up and Move down buttons to place documents in the exact sequence you want, or remove any file you added by mistake.',
    },
    {
      title: 'Set the file name and merge',
      text: 'Optionally customize the output file name, then select Merge PDFs. Your browser combines every page locally and starts the download.',
    },
  ],
  faqs: [
    {
      question: 'Are my PDF files uploaded to a server when merging?',
      answer:
        'No. All reading, page copying, and PDF generation run inside your browser tab using JavaScript. Your documents never leave your device.',
    },
    {
      question: 'Is there a file count or page limit?',
      answer:
        'There is no artificial server cap. Practical limits depend only on your device memory; most browsers handle dozens of PDFs totaling tens of megabytes smoothly.',
    },
    {
      question: 'Does merging keep text searchable and links intact?',
      answer:
        'Yes. Pages are copied directly at the PDF object level rather than rasterized, so selectable text, vector graphics, and page sizes are preserved.',
    },
    {
      question: 'What if one of my PDFs is password protected?',
      answer:
        'Encrypted PDFs cannot be merged until the password is removed. Unlock the file in your PDF viewer first, then add the unlocked copy here.',
    },
  ],
};

export default tool;
