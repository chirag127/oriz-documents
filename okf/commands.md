---
type: Reference
description: Build, test, lint, budget, e2e and store commands for oriz-documents, with healthy output.
tags: [commands, ci]
generated:
  by: claude
  at: 2026-12-10
---

# Commands

All commands run from the repo root with pnpm 12. Each one exits non-zero on failure.

| Job | Command | Healthy output (tail) |
| --- | --- | --- |
| Install | `pnpm install --frozen-lockfile` | `Done in ...` |
| Type-check | `pnpm typecheck` | no output, exit 0 |
| Lint | `pnpm lint` | `Checked N files in ...ms. No fixes applied.` |
| Format | `pnpm format` | `Fixed N files` or `No fixes applied.` |
| Unit tests | `pnpm test` | `Test Files  N passed (N)` |
| Build | `pnpm build` | `postbuild: assets under out/_documents/_next, no unprefixed /_next/ URLs.` |
| JS budget | `pnpm check:budget` | `Budget OK (limit 220 KB gzip per page, N pages)` |
| End-to-end | `pnpm test:e2e` | `N passed` |
| Preview | `pnpm preview` | serves `out/` on `http://127.0.0.1:4322/` |
| Store text | `pnpm store:listing` | `Wrote store/listing.md: 15 features, ...` |
| Deploy preview | `pnpm deploy` | workers.dev URL only |

## Notes

- Run `pnpm build` before `check:budget`, `test:e2e` and `preview`.
- `check:budget` prints one row per page: `PASS|FAIL  <KB> KB  <N> files  <page>`. It also shows inline JS and the RSC payload size for each page.
- `store:listing` fails if a tool in `lib/pdf/content/` still has placeholder copy (`TODO`), or if a text field is over the store limit.
- CI (`.github/workflows/ci.yml`) runs on push and pull requests to `main`. The order is install, typecheck, lint, test, build, check:budget, Playwright Chromium install and test:e2e.
