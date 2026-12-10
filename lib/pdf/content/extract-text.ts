import type { PdfToolDef } from '../registry';

const tool: PdfToolDef = {
  slug: 'extract-text',
  name: 'Extract text from PDF',
  shortName: 'Extract text',
  group: 'extract',
  tagline: 'Copy the text of a PDF into plain text you can edit and save.',
  description:
    'Extract text from a PDF in your browser. Pick all pages or a range, edit and copy the plain text, or download it as a .txt file. Your PDF is never uploaded.',
  icon: 'file-text',
  badge: 'Client-side',
  howToTitle: 'How to extract text from a PDF in your browser',
  steps: [
    {
      title: 'Add your PDF',
      text: 'Choose a PDF file or drop it into the upload area. The file stays in your browser.',
    },
    {
      title: 'Extract the text',
      text: 'Optionally type a page range, then select Extract text. The text of each page appears in the text box.',
    },
    {
      title: 'Copy or download',
      text: 'Edit the text if you like, then select Copy to clipboard or Download .txt to save it.',
    },
  ],
  faqs: [
    {
      question: 'Is my PDF uploaded to read the text?',
      answer: 'No. The text is read by a PDF engine that runs inside your browser tab. Nothing is uploaded.',
    },
    {
      question: 'Why is the text empty for some pages?',
      answer:
        'Those pages are probably scanned images with no text layer. This tool reads real text only. It does not run OCR.',
    },
    {
      question: 'Is the layout kept?',
      answer:
        'The tool keeps lines and paragraphs, but not columns, tables or fonts. The output is plain text you can edit.',
    },
  ],
};

export default tool;
