import { PdfToolPage, pdfToolMetadata } from '@/components/pdf/PdfToolPage';
import SplitTool from '@/components/pdf/tools/SplitTool';

export const metadata = pdfToolMetadata('split');

export default function SplitPage() {
  return (
    <PdfToolPage slug="split">
      <SplitTool />
    </PdfToolPage>
  );
}
