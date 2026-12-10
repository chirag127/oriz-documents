import type { PdfToolDef } from '../registry';

const tool: PdfToolDef = {
  slug: 'decrypt',
  name: 'Unlock PDF',
  shortName: 'Unlock',
  group: 'security',
  tagline: 'Remove the password from a PDF you are allowed to open.',
  description:
    'Unlock a PDF in your browser. Enter the password once, remove the encryption, and download an unlocked copy you can merge, split or edit. Nothing is uploaded.',
  icon: 'unlock',
  badge: 'Client-side',
  howToTitle: 'How to remove a password from a PDF in your browser',
  steps: [
    {
      title: 'Add the protected PDF',
      text: 'Choose the password protected PDF or drop it into the upload area. It stays in your browser.',
    },
    {
      title: 'Enter the password',
      text: 'Type the password that opens the file, or the owner password, then select Unlock PDF.',
    },
    {
      title: 'Download or keep working',
      text: 'Download the unlocked copy, or replace the file in the workspace and go straight to another PDF tool.',
    },
  ],
  faqs: [
    {
      question: 'Is my PDF or password uploaded?',
      answer:
        'No. The password is checked and removed inside your browser with qpdf compiled to WebAssembly. Nothing leaves your device.',
    },
    {
      question: 'Can this tool crack a PDF password I do not know?',
      answer: 'No. You need the correct password. The tool only removes a password that you already know.',
    },
    {
      question: 'Can I unlock a PDF that opens without a password?',
      answer:
        'Yes. Some PDFs open freely but block printing or editing. Leave the password empty or enter the owner password to remove those limits.',
    },
  ],
};

export default tool;
