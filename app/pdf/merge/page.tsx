import { PdfToolPage, pdfToolMetadata } from '@/components/pdf/PdfToolPage';
import MergeTool from '@/components/pdf/tools/MergeTool';

export const metadata = pdfToolMetadata('merge');

export default function MergePage() {
  return (
    <PdfToolPage slug="merge">
      <MergeTool />
    </PdfToolPage>
  );
}
