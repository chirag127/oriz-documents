import { PdfToolPage, pdfToolMetadata } from '@/components/pdf/PdfToolPage';
import FillFormsTool from '@/components/pdf/tools/FillFormsTool';

export const metadata = pdfToolMetadata('fill-forms');

export default function FillFormsPage() {
  return (
    <PdfToolPage slug="fill-forms">
      <FillFormsTool />
    </PdfToolPage>
  );
}
