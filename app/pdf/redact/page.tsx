import { PdfToolPage, pdfToolMetadata } from '@/components/pdf/PdfToolPage';
import RedactTool from '@/components/pdf/tools/RedactTool';

export const metadata = pdfToolMetadata('redact');

export default function RedactPage() {
  return (
    <PdfToolPage slug="redact">
      <RedactTool />
    </PdfToolPage>
  );
}
