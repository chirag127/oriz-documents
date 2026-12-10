import { PdfToolPage, pdfToolMetadata } from '@/components/pdf/PdfToolPage';
import ImagesToPdfTool from '@/components/pdf/tools/ImagesToPdfTool';

export const metadata = pdfToolMetadata('images-to-pdf');

export default function ImagesToPdfPage() {
  return (
    <PdfToolPage slug="images-to-pdf">
      <ImagesToPdfTool />
    </PdfToolPage>
  );
}
