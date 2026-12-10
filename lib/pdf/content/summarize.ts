import type { PdfToolDef } from '../registry';

const tool: PdfToolDef = {
  slug: 'summarize',
  name: 'Summarize PDF and ask questions',
  shortName: 'Summary & Q&A',
  group: 'extract',
  tagline: 'Get an instant offline summary, then ask questions about the PDF.',
  description:
    'Summarize a PDF in your browser with an instant offline summary, then ask questions answered with page citations. Optional AI uses free providers you choose.',
  icon: 'sparkles',
  badge: 'Offline + AI',
  howToTitle: 'How to summarize a PDF and ask questions',
  steps: [
    {
      title: 'Add your PDF',
      text: 'Choose a PDF with a text layer. Scanned PDFs need OCR first.',
    },
    {
      title: 'Read the summary',
      text: 'An offline extractive summary and keywords appear at once. Select AI summary for a rewritten summary.',
    },
    {
      title: 'Ask a question',
      text: 'Type a question. Matching passages are shown with page numbers, and AI can answer from them.',
    },
  ],
  faqs: [
    {
      question: 'Does the offline summary use AI?',
      answer: 'No. It ranks the most central sentences of the document (TextRank) on your device.',
    },
    {
      question: 'What is sent when I use AI?',
      answer:
        'Only the text excerpts needed for the answer are sent to the AI provider chosen in Settings. The PDF file itself is never sent.',
    },
    {
      question: 'Can I turn AI off?',
      answer:
        'Yes. Decline AI when asked, or turn providers off in Settings. The offline summary and search keep working.',
    },
  ],
};

export default tool;
