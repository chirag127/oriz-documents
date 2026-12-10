import { PdfToolPage, pdfToolMetadata } from '@/components/pdf/PdfToolPage';
import ExtractImagesTool from '@/components/pdf/tools/ExtractImagesTool';

export const metadata = pdfToolMetadata('extract-images');

export default function ExtractImagesPage() {
  return (
    <PdfToolPage slug="extract-images">
      <ExtractImagesTool />
    </PdfToolPage>
  );
}
