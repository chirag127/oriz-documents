import type { ReactNode } from 'react';
import { PdfWorkspaceProvider } from '@/components/pdf/workspace';

export default function PdfLayout({ children }: { readonly children: ReactNode }) {
  return <PdfWorkspaceProvider>{children}</PdfWorkspaceProvider>;
}
