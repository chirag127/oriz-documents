import type { PdfToolDef } from '../registry';

const tool: PdfToolDef = {
  slug: 'encrypt',
  name: 'Protect PDF',
  shortName: 'Protect',
  group: 'security',
  tagline: 'Add a password to a PDF with strong AES-256 encryption.',
  description:
    'Protect a PDF with a password in your browser. Use AES-256, choose print, copy and edit permissions, and download the locked file. Nothing is uploaded.',
  icon: 'lock',
  badge: 'AES-256',
  howToTitle: 'How to password protect a PDF in your browser',
  steps: [
    {
      title: 'Add your PDF',
      text: 'Choose a PDF file or drop it into the upload area. The file stays in your browser.',
    },
    {
      title: 'Set a password and permissions',
      text: 'Type the password needed to open the file. Optionally add an owner password and choose what people may do.',
    },
    {
      title: 'Protect and download',
      text: 'Select Protect PDF. The file is encrypted with AES-256 on your device, then you can download it.',
    },
  ],
  faqs: [
    {
      question: 'Is my PDF or password uploaded?',
      answer:
        'No. Encryption runs inside your browser with qpdf compiled to WebAssembly. The file and the password stay on your device.',
    },
    {
      question: 'What if I forget the password?',
      answer:
        'The password cannot be recovered. Nothing is stored on a server, so keep the password somewhere safe.',
    },
    {
      question: 'What is the owner password for?',
      answer:
        'The owner password controls the permissions, such as printing and editing. If you leave it empty, the open password is used.',
    },
    {
      question: 'Do all PDF readers respect the permissions?',
      answer:
        'Most readers do, but some programs ignore them. The open password is the part that really protects the content.',
    },
  ],
};

export default tool;
