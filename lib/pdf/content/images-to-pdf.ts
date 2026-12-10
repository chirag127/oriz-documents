import type { PdfToolDef } from '../registry';

const tool: PdfToolDef = {
  slug: 'images-to-pdf',
  name: 'Images to PDF',
  shortName: 'Images to PDF',
  group: 'convert',
  tagline: 'Turn JPG, PNG, and WebP photos or scans into one clean PDF.',
  description:
    'Convert JPG, PNG, and WebP images into a single PDF document right in your browser. Reorder images, pick A4, Letter, or Fit-to-Image sizing, and set page margins.',
  icon: 'file-plus',
  badge: 'A4 / Letter / Fit',
  howToTitle: 'How to turn images into a single PDF',
  steps: [
    {
      title: 'Add your photos or scans',
      text: 'Select or drop one or more JPEG, PNG, or WebP images. Thumbnails appear immediately so you can check each image.',
    },
    {
      title: 'Order images and choose page layout',
      text: 'Move images up or down into the order you want, then pick A4 Portrait, A4 Landscape, US Letter, or Fit to image along with your preferred margin.',
    },
    {
      title: 'Build and download the PDF',
      text: 'Optionally enter a custom file name, select Create PDF, and save the finished document straight from your browser.',
    },
  ],
  faqs: [
    {
      question: 'Which image formats are supported?',
      answer:
        'JPEG and PNG files are embedded directly without re-encoding. WebP and other browser-readable images are converted cleanly to PNG in memory before embedding.',
    },
    {
      question: 'What is the difference between A4 and Fit to image?',
      answer:
        'A4 and US Letter place every image centered on a uniform print page with your chosen margin. Fit to image sizes each PDF page to match the exact dimensions of its image with no extra border.',
    },
    {
      question: 'Will my photos lose quality?',
      answer:
        'Original JPEG and PNG bytes are embedded directly into the PDF without recompression, preserving the quality of your source files.',
    },
    {
      question: 'Are my photos stored anywhere online?',
      answer:
        'Never. Images stay in your browser tab memory and are cleared as soon as you reset the list or close the tab.',
    },
  ],
};

export default tool;
