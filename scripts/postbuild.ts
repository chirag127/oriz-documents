// Moves out/_next to out/_documents/_next to match assetPrefix '/_documents' (next.config.mjs),
// then checks that no HTML page still points at an unprefixed /_next/ URL.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const out = resolve(process.cwd(), 'out');
const from = join(out, '_next');
const toParent = join(out, '_documents');
const to = join(toParent, '_next');

if (!existsSync(out)) {
  console.error('Missing out/. Run next build first.');
  process.exit(1);
}

if (existsSync(from)) {
  mkdirSync(toParent, { recursive: true });
  rmSync(to, { recursive: true, force: true });
  renameSync(from, to);
}

// Next.js 16 static export writes RSC segment prefetch files as nested folders
// (invoice/__next.invoice/__PAGE__.txt), but the client router requests flat dotted names
// (invoice/__next.invoice.__PAGE__.txt). A static host has no rewrite, so flatten them here.
function flattenSegments(dir: string): number {
  let moved = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (!entry.isDirectory()) continue;
    if (entry.name.startsWith('__next.')) {
      const walk = (current: string, prefix: string): void => {
        for (const child of readdirSync(current, { withFileTypes: true })) {
          const childPath = join(current, child.name);
          const name = `${prefix}.${child.name}`;
          if (child.isDirectory()) walk(childPath, name);
          else {
            renameSync(childPath, join(dir, name));
            moved += 1;
          }
        }
      };
      walk(full, entry.name);
      rmSync(full, { recursive: true, force: true });
    } else if (entry.name !== '_documents') {
      moved += flattenSegments(full);
    }
  }
  return moved;
}

const flattened = flattenSegments(out);

function htmlFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(full);
    return entry.name.endsWith('.html') ? [full] : [];
  });
}

const bad = htmlFiles(out).filter((file) => /(?:src|href)="\/_next\//.test(readFileSync(file, 'utf8')));
if (bad.length > 0) {
  console.error(`Unprefixed /_next/ URLs in: ${bad.join(', ')}`);
  process.exit(1);
}
function countFiles(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    total += entry.isDirectory() ? countFiles(full) : 1;
  }
  return total;
}

const MAX_STATIC_FILES = 19_000;
const totalFiles = countFiles(out);
if (totalFiles > MAX_STATIC_FILES) {
  console.error(
    `Output file count ${totalFiles} exceeds Cloudflare Workers safety limit (${MAX_STATIC_FILES}).`,
  );
  process.exit(1);
}

console.log(`postbuild: flattened ${flattened} RSC segment files; ${totalFiles} total files in out/.`);
console.log('postbuild: assets under out/_documents/_next, no unprefixed /_next/ URLs.');
