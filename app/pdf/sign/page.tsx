import { PdfToolPage, pdfToolMetadata } from '@/components/pdf/PdfToolPage';
import SignTool from '@/components/pdf/tools/SignTool';

export const metadata = pdfToolMetadata('sign');

export default function SignPage() {
  return (
    <PdfToolPage slug="sign">
      <SignTool />
    </PdfToolPage>
  );
}
