import type { PdfToolDef } from '../registry';

const tool: PdfToolDef = {
  slug: 'fill-forms',
  name: 'Fill PDF forms',
  shortName: 'Fill forms',
  group: 'edit',
  tagline: 'Fill in PDF form fields or type text onto flat PDFs.',
  description:
    'Fill PDF forms in your browser. Edit text boxes, check boxes and drop-downs, add text to flat PDFs, flatten the result and download it. Nothing is uploaded.',
  icon: 'form',
  badge: 'AcroForm',
  howToTitle: 'How to fill a PDF form in your browser',
  steps: [
    {
      title: 'Add the form',
      text: 'Choose a PDF form. The tool lists every fillable field it finds.',
    },
    {
      title: 'Fill the fields',
      text: 'Type into text fields, tick check boxes and pick options. For flat PDFs, add text boxes at a position.',
    },
    {
      title: 'Download',
      text: 'Optionally flatten the form so nobody can change it, then download the filled PDF.',
    },
  ],
  faqs: [
    {
      question: 'What if my PDF has no fillable fields?',
      answer: 'Use Add text to place your own text at any position on a page.',
    },
    {
      question: 'What does flatten mean?',
      answer:
        'Flattening turns the form fields into plain page content, so the values can no longer be edited.',
    },
    {
      question: 'Are my answers uploaded?',
      answer: 'No. All filling happens in your browser.',
    },
  ],
};

export default tool;
