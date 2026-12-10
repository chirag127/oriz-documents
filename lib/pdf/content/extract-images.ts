import type { PdfToolDef } from '../registry';

const tool: PdfToolDef = {
  slug: 'extract-images',
  name: 'Extract images from PDF',
  shortName: 'Extract images',
  group: 'extract',
  tagline: 'Save the photos and pictures inside a PDF as image files.',
  description:
    'Extract images from a PDF in your browser. Get embedded photos as JPEG or PNG files, preview them, and download one or all as a ZIP. Your PDF is never uploaded.',
  icon: 'images',
  badge: 'Client-side',
  howToTitle: 'How to extract images from a PDF in your browser',
  steps: [
    {
      title: 'Add your PDF',
      text: 'Choose a PDF file or drop it into the upload area. The file stays in your browser.',
    },
    {
      title: 'Extract the images',
      text: 'Optionally type a page range, then select Extract images. Previews of each image appear as they are found.',
    },
    {
      title: 'Download the images',
      text: 'Download single images, or select Download all as ZIP to save every image in one file.',
    },
  ],
  faqs: [
    {
      question: 'Are my files uploaded to extract images?',
      answer: 'No. The images are decoded inside your browser tab. Your PDF never leaves your device.',
    },
    {
      question: 'Are the images saved at their original quality?',
      answer:
        'Yes. Plain JPEG photos are saved as the original bytes. Other images are saved as lossless PNG at their full size.',
    },
    {
      question: 'Why does an image appear only once?',
      answer:
        'When the same image is used on several pages, such as a logo, the tool saves it once, from the first page it appears on.',
    },
    {
      question: 'Why are some pictures missing?',
      answer:
        'Drawings made of vector shapes or text are not images. To save a whole page as a picture, use PDF to images.',
    },
  ],
};

export default tool;
