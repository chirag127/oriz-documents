import { PdfToolPage, pdfToolMetadata } from '@/components/pdf/PdfToolPage';
import CompressTool from '@/components/pdf/tools/CompressTool';

export const metadata = pdfToolMetadata('compress');

export default function CompressPage() {
  return (
    <PdfToolPage slug="compress">
      <CompressTool />
    </PdfToolPage>
  );
}
