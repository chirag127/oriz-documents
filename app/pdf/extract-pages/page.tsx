import { PdfToolPage, pdfToolMetadata } from '@/components/pdf/PdfToolPage';
import ExtractPagesTool from '@/components/pdf/tools/ExtractPagesTool';

export const metadata = pdfToolMetadata('extract-pages');

export default function ExtractPagesPage() {
  return (
    <PdfToolPage slug="extract-pages">
      <ExtractPagesTool />
    </PdfToolPage>
  );
}
