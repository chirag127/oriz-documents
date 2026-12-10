import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Page not found | Oriz Documents',
  description: 'This page does not exist. Pick one of the free document tools instead.',
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <>
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p className="mt-2 text-muted-foreground">This page does not exist. Try one of these instead:</p>
      <ul className="mt-6 grid gap-2">
        <li>
          <Link className="font-medium hover:underline" href="/pdf/">
            PDF tools
          </Link>
        </li>
        <li>
          <Link className="font-medium hover:underline" href="/invoice/">
            Invoice generator
          </Link>
        </li>
        <li>
          <Link className="font-medium hover:underline" href="/resume/">
            Resume builder
          </Link>
        </li>
      </ul>
    </>
  );
}
