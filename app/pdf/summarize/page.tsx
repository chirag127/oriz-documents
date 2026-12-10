import { PdfToolPage, pdfToolMetadata } from '@/components/pdf/PdfToolPage';
import SummarizeTool from '@/components/pdf/tools/SummarizeTool';

export const metadata = pdfToolMetadata('summarize');

export default function SummarizePage() {
  return (
    <PdfToolPage slug="summarize">
      <SummarizeTool />
    </PdfToolPage>
  );
}
