# Oriz Documents: agent instructions

Free document tools that run in the browser, all served from one domain:

- `oriz.in/pdf/`: 19 PDF tools (including sign, fill forms, redact, page numbers and watermark, OCR to fields, summary and Q&A).
- `oriz.in/invoice/`: a GST invoice generator (GSTIN check, HSN/SAC lookup, UPI QR, AI line items).
- `oriz.in/resume/`: an ATS resume builder (keyword match, AI bullet rewrite, cover letter).

Files never leave the device. Read `okf/index.md` first. It links the architecture, the commands and the decisions.

## Stack

- Next.js 16.5.1 App Router with `output: 'export'` and `trailingSlash: true`.
- The build runs through webpack (`next build --webpack`).
- In production, assets live under `assetPrefix: '/_documents'`. `scripts/postbuild.ts` moves `out/_next` to `out/_documents/_next`.
- React 19, Tailwind 4 and shadcn/ui with the default look. Lucide icons.
- PDF work uses `@cantoo/pdf-lib`, `pdfjs-dist`, `@neslinesli93/qpdf-wasm` and `tesseract.js` (OCR). UPI QR uses `uqr`.
- UI primitives use `@base-ui/react` (no radix-ui in this repo). AI uses vendored `@chirag127/oz-ai` and `@chirag127/ai-settings` through `components/ai/LazyAiAssist.tsx` (dynamic import, consent once per device).
- PWA through Serwist 9.6.0. `app/sw.ts` is built to `/_documents/sw.js` and registered with scope `/`.
- TypeScript strict, Biome, Vitest, Playwright. pnpm 12, Node 22.14 or newer (Node 26 locally).
- The site is hosted as a Cloudflare Worker with static assets (`wrangler.jsonc`). Previews go to workers.dev only.

## Commands

Each command exits non-zero on failure.

| Job | Command | Healthy output (tail) |
| --- | --- | --- |
| Type-check | `pnpm typecheck` | no output, exit 0 |
| Lint and format check | `pnpm lint` | `Checked N files in ...ms. No fixes applied.` |
| Unit tests | `pnpm test` | `Test Files  N passed (N)` |
| Build | `pnpm build` | `postbuild: assets under out/_documents/_next, no unprefixed /_next/ URLs.` |
| JS budget | `pnpm check:budget` | `Budget OK (limit 220 KB gzip per page, N pages)` |
| End-to-end tests | `pnpm test:e2e` | `N passed` |
| Store text | `pnpm store:listing` | `Wrote store/listing.md: 15 features, ...` |
| Local preview | `pnpm preview` | serves `out/` on `http://127.0.0.1:4322/` |

- Run `pnpm build` before `pnpm check:budget` and `pnpm test:e2e`.
- CI (`.github/workflows/ci.yml`) runs install, typecheck, lint, test, build, budget and e2e. It has no deploy step yet.

## Rules

- Keep every page at or under 220 KB of gzipped first-load JS. The method is described at the top of `scripts/check-budget.ts`.
- Load heavy libraries (pdf-lib, pdf.js, qpdf) only with dynamic `import()` when a tool runs.
- Never add a CDN. `scripts/copy-assets.ts` copies the pdf.js, qpdf and tesseract files into `public/pdf/` before each build.
- `scripts/postbuild.ts` fails the build above 19,000 output files (Workers static asset limit).
- Deploy only to `*.workers.dev`. Do not add `oriz.in` routes or DNS records.
- Tool copy lives in `lib/pdf/content/<slug>.ts`. Sitemap, store listing and pages all read `lib/pdf/registry.ts`.
- Store packaging steps are in `PWABUILDER.md`.

## Architecture phases

- The shell uses `@chirag127/layout` from `oriz-kit`, installed from `vendor/chirag127-layout-0.2.0.tgz` (a `file:` dependency) until the package is on npm. Header: global oriz.in sections and the settings gear (`https://oriz.in/settings/`). Sidebar: PDF tool groups, Invoice, Resume; it collapses to a 56 px rail and peeks on hover or focus. Nothing is sticky.
- `vendor/` holds every oriz-kit tarball at kit HEAD (oz-ai 3.0.0, ai-settings 0.2.0, layout 0.2.0, ads, auth, consent, seo, sync, telegram). Delete `.next` before building after a tarball change.
- Every AI call passes a `feature` id from `lib/ai-features.ts`. Each feature has the privacy floor `no-log` (files, personal and money details), so `lib/ai.ts` `resolvePrivacy()` never sends them to tiers that may log prompts.
- `components/shell/SiteShell.tsx` builds the sidebar from `lib/pdf/registry.ts` on the server; `DocsShell.tsx` is the client wrapper.
- To update the shell: run `pnpm pack --pack-destination <this repo>/vendor` in `oriz-kit/packages/layout`, then `pnpm install`.
- `lib/seo.ts` and `lib/ai.ts` are still local modules. They are written to be swapped for `@chirag127/seo` and `@chirag127/oz-ai` without changing pages.

## Knowledge

- OKF v0.3 bundle in `okf/`. Update notes in place.
- Never create `log.md`. Never mark notes deprecated: delete or rewrite them.
