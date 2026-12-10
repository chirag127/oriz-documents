import { PdfToolPage, pdfToolMetadata } from '@/components/pdf/PdfToolPage';
import EncryptTool from '@/components/pdf/tools/EncryptTool';

export const metadata = pdfToolMetadata('encrypt');

export default function EncryptPage() {
  return (
    <PdfToolPage slug="encrypt">
      <EncryptTool />
    </PdfToolPage>
  );
}
