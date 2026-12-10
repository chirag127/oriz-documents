import { PdfToolPage, pdfToolMetadata } from '@/components/pdf/PdfToolPage';
import PdfToImagesTool from '@/components/pdf/tools/PdfToImagesTool';

export const metadata = pdfToolMetadata('pdf-to-images');

export default function PdfToImagesPage() {
  return (
    <PdfToolPage slug="pdf-to-images">
      <PdfToImagesTool />
    </PdfToolPage>
  );
}
