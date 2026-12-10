import { PdfToolPage, pdfToolMetadata } from '@/components/pdf/PdfToolPage';
import ExtractTextTool from '@/components/pdf/tools/ExtractTextTool';

export const metadata = pdfToolMetadata('extract-text');

export default function ExtractTextPage() {
  return (
    <PdfToolPage slug="extract-text">
      <ExtractTextTool />
    </PdfToolPage>
  );
}
