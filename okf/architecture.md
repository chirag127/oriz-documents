---
type: Architecture
description: How oriz-documents is built and served as three folders on oriz.in from one static Next.js export.
tags: [architecture, nextjs, pwa, cloudflare]
generated:
  by: claude
  at: 2026-12-10
---

# Architecture

## Folders on one domain

- One repo serves three folders: `/pdf/`, `/invoice/` and `/resume/`.
- `/` and `/privacy/` are built too. On `oriz.in` the main site owns `/`.
- The PDF tool pages are `/pdf/<slug>/`, one for each tool in `lib/pdf/registry.ts`.

## Build output

- `next build --webpack` with `output: 'export'` writes static HTML to `out/`.
- `trailingSlash: true` makes every page a folder with an `index.html` file.
- In production, `assetPrefix` is `/_documents`. `scripts/postbuild.ts` moves `out/_next` to `out/_documents/_next`. It fails if any HTML still points at `/_next/`.
- The prefix keeps the build assets apart from other `oriz.in` folders. Those folders are separate Workers on path routes.
- `scripts/copy-assets.ts` copies the pdf.js worker, fonts and wasm, and also `qpdf.wasm`, into `public/pdf/` before each build. No CDN is used.

## Hosting

- `wrangler.jsonc` deploys `out/` as Worker static assets.
- It uses `not_found_handling: "404-page"` and `html_handling: "auto-trailing-slash"`.
- Previews go to workers.dev only. The path routes on `oriz.in` attach later.
- `public/_headers` sets `Service-Worker-Allowed: /` on the service worker. It also sets immutable caching on `/_documents/_next/static/*`.

## PWA

- `app/sw.ts` is a standard Serwist worker: the precache manifest, `defaultCache` from `@serwist/next/worker`, `skipWaiting` and `clientsClaim`.
- `@serwist/next` builds it to `public/_documents/sw.js`. The file is gitignored.
- `components/shell/SwRegister.tsx` registers `/_documents/sw.js` with scope `/`. It does this in production only.
- `public/pdf/manifest.webmanifest` has `id` and `start_url` set to `/pdf/` and `scope` set to `/`. Its shortcuts point to all three folders.
- Android uses a Bubblewrap TWA (`twa-manifest.json`, package `in.oriz.documents`). Windows uses a PWABuilder MSIX. See `PWABUILDER.md`.

## SEO

- `app/sitemap.ts` (force-static) lists `/`, `/pdf/`, the 19 tool pages, `/invoice/`, `/resume/` and `/privacy/` on `https://oriz.in`.
- `public/robots.txt` allows all crawlers and points to `https://oriz.in/sitemap.xml`.

## Phase A shell, phase B kit

- The shell is `@chirag127/layout` (oriz-kit), installed from `vendor/chirag127-layout-0.2.0.tgz` (collapsible sidebar rail with hover and focus peek, settings gear to `https://oriz.in/settings/`). `components/shell/SiteShell.tsx` builds the sidebar nav (PDF groups, Invoice, Resume) from `lib/pdf/registry.ts` on the server and passes it to the client wrapper `DocsShell.tsx`.
- The header shows the global oriz.in sections; the sidebar is hidden below 1024px, where a drawer opens from the header menu button. Header and sidebar are not sticky.
- The main element id is `main-content`; the invoice and resume print CSS target it. Print hides the kit header, sidebar and footer through `.oriz-shell` rules in `app/globals.css`.
- `lib/seo.ts` is still local. `lib/ai.ts` wraps the shared `@chirag127/ai-settings` store and `@chirag127/oz-ai` client (`getSharedAiClient`); tests can still inject an adapter with `setAiAdapter`.
- `wrangler.jsonc` is assets only with `run_worker_first: false`. There is no `assets.base_path` because this app has no Next.js basePath.
