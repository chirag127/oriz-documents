import { PdfToolPage, pdfToolMetadata } from '@/components/pdf/PdfToolPage';
import DeletePagesTool from '@/components/pdf/tools/DeletePagesTool';

export const metadata = pdfToolMetadata('delete-pages');

export default function DeletePagesPage() {
  return (
    <PdfToolPage slug="delete-pages">
      <DeletePagesTool />
    </PdfToolPage>
  );
}
