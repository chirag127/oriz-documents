import { PdfToolPage, pdfToolMetadata } from '@/components/pdf/PdfToolPage';
import ReorderTool from '@/components/pdf/tools/ReorderTool';

export const metadata = pdfToolMetadata('reorder');

export default function ReorderPage() {
  return (
    <PdfToolPage slug="reorder">
      <ReorderTool />
    </PdfToolPage>
  );
}
