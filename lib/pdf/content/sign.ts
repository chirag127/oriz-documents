import type { PdfToolDef } from '../registry';

const tool: PdfToolDef = {
  slug: 'sign',
  name: 'Sign PDF',
  shortName: 'Sign',
  group: 'edit',
  tagline: 'Draw, type or upload your signature and place it on any page.',
  description:
    'Sign a PDF in your browser. Draw, type or upload a signature, place it on one or more pages, add a name and date line, and download. No upload needed.',
  icon: 'signature',
  badge: 'Draw or type',
  howToTitle: 'How to sign a PDF in your browser',
  steps: [
    {
      title: 'Add your PDF',
      text: 'Choose a PDF file or drop it into the upload area. It stays in this browser tab.',
    },
    {
      title: 'Create your signature',
      text: 'Draw it with a mouse or finger, type your name, or upload a PNG image of your signature.',
    },
    {
      title: 'Place and download',
      text: 'Pick the pages and the position, then select Download signed PDF.',
    },
  ],
  faqs: [
    {
      question: 'Is this a legal digital signature?',
      answer:
        'It adds a visible electronic signature image. It is not a certificate-based digital signature. Many everyday forms accept it, but check what your recipient needs.',
    },
    {
      question: 'Is my signature uploaded?',
      answer: 'No. The signature and the PDF are processed in your browser and never leave your device.',
    },
    {
      question: 'Can I sign several pages at once?',
      answer: 'Yes. Enter the pages, for example 1, 3-4, or choose all pages.',
    },
  ],
};

export default tool;
