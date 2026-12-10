import withSerwistInit from '@serwist/next';

// All build assets live under /_documents/ so they never collide with other oriz.in folders,
// which are separate Workers on path routes. scripts/postbuild.ts moves out/_next there.
export const ASSET_PREFIX = '/_documents';
const isProd = process.env.NODE_ENV === 'production';

// HTML pages precached so the installed app opens offline. Keep in sync with app/sitemap.ts.
const PDF_SLUGS = [
  'merge',
  'split',
  'compress',
  'pdf-to-images',
  'images-to-pdf',
  'rotate',
  'reorder',
  'delete-pages',
  'extract-pages',
  'extract-text',
  'extract-images',
  'sign',
  'fill-forms',
  'redact',
  'watermark',
  'ocr-fields',
  'summarize',
  'encrypt',
  'decrypt',
];
const PAGES = ['/', '/pdf/', ...PDF_SLUGS.map((slug) => `/pdf/${slug}/`), '/invoice/', '/resume/', '/privacy/'];
const BUILD_REVISION = Date.now().toString(36);

const withSerwist = withSerwistInit({
  swSrc: 'app/sw.ts',
  swDest: 'public/_documents/sw.js',
  register: false,
  disable: !isProd,
  // Precache only small shell files from public/. Heavy pdf.js, qpdf and tesseract assets
  // are cached at runtime the first time a tool needs them.
  globPublicPatterns: ['pdf/manifest.webmanifest', 'pdf/favicon.svg', 'pdf/icons/*.png'],
  additionalPrecacheEntries: PAGES.map((url) => ({ url, revision: BUILD_REVISION })),
  // Windows builds emit backslashes in public file URLs; normalize them.
  manifestTransforms: [
    async (entries) => ({
      manifest: entries.map((entry) => ({ ...entry, url: entry.url.replaceAll('\\', '/') })),
      warnings: [],
    }),
  ],
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  trailingSlash: true,
  assetPrefix: isProd ? ASSET_PREFIX : undefined,
  images: {
    unoptimized: true,
  },
  // Optimize barrel packages so every page keeps first-load JS well below the 220 KB budget.
  experimental: {
    optimizePackageImports: ['@base-ui/react', 'radix-ui', 'lucide-react', '@chirag127/oz-ai', '@chirag127/ai-settings'],
  },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // qpdf-wasm (Emscripten) and tesseract.js reference Node built-ins behind runtime checks.
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
        process: false,
      };
    }
    return config;
  },
};

export default withSerwist(nextConfig);
