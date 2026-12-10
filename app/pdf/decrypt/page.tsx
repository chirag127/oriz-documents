import { PdfToolPage, pdfToolMetadata } from '@/components/pdf/PdfToolPage';
import DecryptTool from '@/components/pdf/tools/DecryptTool';

export const metadata = pdfToolMetadata('decrypt');

export default function DecryptPage() {
  return (
    <PdfToolPage slug="decrypt">
      <DecryptTool />
    </PdfToolPage>
  );
}
