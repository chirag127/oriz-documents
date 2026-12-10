import { PdfToolPage, pdfToolMetadata } from '@/components/pdf/PdfToolPage';
import RotateTool from '@/components/pdf/tools/RotateTool';

export const metadata = pdfToolMetadata('rotate');

export default function RotatePage() {
  return (
    <PdfToolPage slug="rotate">
      <RotateTool />
    </PdfToolPage>
  );
}
