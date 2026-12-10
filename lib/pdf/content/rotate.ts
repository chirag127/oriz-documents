import type { PdfToolDef } from '../registry';

const tool: PdfToolDef = {
  slug: 'rotate',
  name: 'Rotate PDF',
  shortName: 'Rotate',
  group: 'organize',
  tagline: 'Turn all pages or single pages of a PDF by 90 or 180 degrees.',
  description:
    'Rotate PDF pages in your browser. Turn every page or only the ones you pick by 90 or 180 degrees, preview the result, and download it with no upload needed.',
  icon: 'rotate',
  badge: 'Client-side',
  howToTitle: 'How to rotate PDF pages in your browser',
  steps: [
    {
      title: 'Add your PDF',
      text: 'Choose a PDF file or drop it into the upload area. Page thumbnails appear after a moment.',
    },
    {
      title: 'Rotate pages',
      text: 'Use the buttons under each thumbnail to turn one page, or rotate all pages or only the selected pages at once.',
    },
    {
      title: 'Download the result',
      text: 'Select Download rotated PDF to save the file. You can also apply the change to the workspace and keep editing.',
    },
  ],
  faqs: [
    {
      question: 'Is my PDF uploaded when I rotate it?',
      answer: 'No. The PDF is read and changed inside your browser tab. The file never leaves your device.',
    },
    {
      question: 'Does rotating reduce the quality of my PDF?',
      answer:
        'No. The tool only changes the rotation setting of each page. Text, images and links stay exactly as they were.',
    },
    {
      question: 'Can I rotate only some pages?',
      answer:
        'Yes. Click the thumbnails to select pages, then use Rotate selected, or use the buttons under a single page.',
    },
    {
      question: 'Can I rotate a password protected PDF?',
      answer: 'Remove the password first with the Unlock PDF tool, then rotate the unlocked copy here.',
    },
  ],
};

export default tool;
