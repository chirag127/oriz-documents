import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { SiteShell } from '@/components/shell/SiteShell';
import { SwRegister } from '@/components/shell/SwRegister';
import { SITE } from '@/lib/seo';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: `${SITE.name}: ${SITE.tagline}`,
  description: SITE.tagline,
  manifest: '/pdf/manifest.webmanifest',
  icons: {
    icon: [{ url: '/pdf/favicon.svg', type: 'image/svg+xml' }],
    apple: [{ url: '/pdf/icons/pwa-192.png' }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
  colorScheme: 'light dark',
};

const THEME_INIT = `(() => {
  let stored = null;
  try { stored = localStorage.getItem('theme'); } catch {}
  const dark = stored === 'dark' || (stored !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
})();`;

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: tiny theme init script prevents flash */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body className="min-h-svh antialiased">
        <SiteShell>{children}</SiteShell>
        <SwRegister />
      </body>
    </html>
  );
}
