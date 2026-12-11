---
type: Reference
description: Decisions behind oriz-documents (framework, asset prefix, PDF libraries, PWA, JS budget, swappable shell).
tags: [decisions, nextjs, pwa, budget]
generated:
  by: claude
  at: 2026-12-10
---

# Decisions

## Next.js 16 static export (2026-12-10)

- Public sites use Next.js 16 App Router with `output: 'export'` (grill round 19, f1).
- Pages are static HTML at build time. No server runtime.

## `/_documents` asset prefix (2026-12-10)

- Every `oriz.in` folder is a separate Worker on a path route. A shared `/_next/` path would collide between them.
- All build assets therefore live under `/_documents/`. `scripts/postbuild.ts` moves them and checks the result.

## PDF libraries (2026-12-10)

- `@cantoo/pdf-lib` 2.11.1 (MIT): creates and edits PDFs, and handles merge, split, rotate and pages.
- `pdfjs-dist` 6.5.438 (Apache-2.0): renders pages and extracts text.
- `@neslinesli93/qpdf-wasm` 0.3.1 (ISC, last published 2026-11-03): AES-256 encrypt and decrypt. Its wasm is served from `/pdf/wasm/qpdf.wasm`.
- All three are free and open source. They load with dynamic `import()` only when a tool runs.

## Serwist PWA (2026-12-10)

- `@serwist/next` and `serwist` 9.6.0 build the service worker from `app/sw.ts`.
- The worker lives at `/_documents/sw.js` with scope `/`, so one install covers `/pdf/`, `/invoice/` and `/resume/`.
- One manifest (`/pdf/manifest.webmanifest`) feeds both the Android TWA (`in.oriz.documents`) and the Windows MSIX.

## 220 KB JS budget (2026-12-10)

- The CI hard gate is 220 KB of gzipped first-load JS per page (grill round 19, f1).
- It was raised from 100 KB because a Next.js App Router page with a shadcn sidebar measured about 215 KB (round 18 public-sites research).
- The method follows round 18: count script tags, preloads and static imports, deduplicated and gzipped at level 9. The inline RSC payload is shown but not counted.

## Phase A swappable shell, SEO and AI stub (2026-12-10)

- Phase A ships a local shell (`components/shell/`), a local SEO module (`lib/seo.ts`) and an AI stub (`lib/ai.ts`). The AI stub fails gracefully when no provider is set.
- Their interfaces match the `oriz-kit` packages. Phase B swaps them for `@chirag127/*` packages, such as `@chirag127/oz-ai`, without page changes.
- 2026-12-10: the local shell was replaced by `@chirag127/layout`. It is vendored as a packed tarball (`file:` dependency) because this repo is not in the oriz-kit workspace and the package is not on npm yet. Switch to the npm version once it is published.

## Build fixes found in the first real build (2026-12-10)

- `experimental.optimizePackageImports: ['radix-ui', 'lucide-react']` in `next.config.mjs`. Without it the `radix-ui` barrel put all of Radix (about 75 KB gzip) on every page. First-load JS fell from 227-240 KB to 151-166 KB.
- `scripts/postbuild.ts` flattens RSC segment files. Next.js 16 export writes `invoice/__next.invoice/__PAGE__.txt`, but the client requests `invoice/__next.invoice.__PAGE__.txt`. Without the fix every client navigation logged 404s.
- Serwist precache is limited to the manifest, icons and the 18 HTML pages. The pdf.js fonts and wasm and `qpdf.wasm` (about 6 MB) are cached at runtime. A manifest transform turns Windows backslashes in public URLs into slashes.
- Webpack builds the service worker, so `@serwist/next` is used. `@serwist/turbopack` was not tried.

## Round 21 update (2026-12-11)

- Kit tarballs re-vendored from `oriz-kit/.tarballs`. `pnpm-workspace.yaml` overrides `@chirag127/oz-ai` to the vendored tarball because ai-settings depends on it and it is not on npm yet.
- 2026-12-11 (kit HEAD 83c9487): `@chirag127/oz-ai` 3.0.0 (default chain g4f auto first, then the other g4f tiers, Pollinations, GrexLabs, Chrome AI, WebLLM, BYOK), `@chirag127/ai-settings` 0.2.0 (schema 2) and `@chirag127/layout` 0.2.0 (collapsible sidebar, Base UI tooltips). The ads, auth, consent, seo, sync and telegram tarballs are vendored too so `vendor/` matches the kit.
- AI privacy: every feature in `lib/ai-features.ts` has the floor `no-log`, because each one sends PDF text, resume details or invoice money details. `resolvePrivacy()` in `lib/ai.ts` takes the strictest of the floor, the user's per-feature choice (`privacyFor`) and any explicit option. So the gpt4free tiers and GrexLabs never get these prompts; Pollinations, on-device AI and the user's own keys can. This app has no settings page; the shared panel lives at `oriz.in/settings/`, and `AI_FEATURES` is the list to pass to its `features` prop.
- Local shadcn primitives moved from radix-ui to `@base-ui/react` 1.9.0 (`useRender` + `mergeProps` replace `asChild`).
- AI runs only through `LazyAiAssist` (next/dynamic) so oz-ai stays out of first-load JS. Every AI feature has a no-AI path: TextRank summary, keyword passage search, regex field extraction, offline ATS keyword match.
- Six new PDF tools: sign, fill forms, redact, page numbers and watermark, OCR to fields, summary and Q&A. Redaction rasterizes only the redacted pages so hidden text is removed, not covered.
- OCR uses Tesseract.js 7 with LSTM cores and English `4.0.0_best_int` data served from `/pdf/tesseract/` (no CDN). It downloads only after the user selects Run OCR.
- Invoice: GSTIN format + Mod-36 checksum, intra/inter-state hint, offline HSN/SAC table with GST rates, NPCI `upi://pay` QR via `uqr`.
