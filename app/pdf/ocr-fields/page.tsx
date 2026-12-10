import { PdfToolPage, pdfToolMetadata } from '@/components/pdf/PdfToolPage';
import OcrFieldsTool from '@/components/pdf/tools/OcrFieldsTool';

export const metadata = pdfToolMetadata('ocr-fields');

export default function OcrFieldsPage() {
  return (
    <PdfToolPage slug="ocr-fields">
      <OcrFieldsTool />
    </PdfToolPage>
  );
}
