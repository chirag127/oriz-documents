import { PdfToolPage, pdfToolMetadata } from '@/components/pdf/PdfToolPage';
import WatermarkTool from '@/components/pdf/tools/WatermarkTool';

export const metadata = pdfToolMetadata('watermark');

export default function WatermarkPage() {
  return (
    <PdfToolPage slug="watermark">
      <WatermarkTool />
    </PdfToolPage>
  );
}
