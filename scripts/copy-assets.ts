// Copies runtime assets into public/ before each build so they are served from our own routes (no CDN):
// - pdf.js worker, standard fonts and wasm decoders -> public/pdf/pdfjs/
// - qpdf.wasm (encrypt/decrypt tools) -> public/pdf/wasm/qpdf.wasm
// Both folders are gitignored.
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = process.cwd();
const pdfjs = resolve(root, 'node_modules', 'pdfjs-dist');
const qpdf = resolve(root, 'node_modules', '@neslinesli93', 'qpdf-wasm', 'dist', 'qpdf.wasm');
const pdfjsTarget = resolve(root, 'public', 'pdf', 'pdfjs');
const wasmTarget = resolve(root, 'public', 'pdf', 'wasm');

for (const required of [pdfjs, qpdf]) {
  if (!existsSync(required)) {
    console.error(`Missing ${required}. Run pnpm install first.`);
    process.exit(1);
  }
}

rmSync(pdfjsTarget, { recursive: true, force: true });
mkdirSync(pdfjsTarget, { recursive: true });
for (const folder of ['standard_fonts', 'wasm']) {
  cpSync(join(pdfjs, folder), join(pdfjsTarget, folder), { recursive: true });
}
cpSync(join(pdfjs, 'build', 'pdf.worker.min.mjs'), join(pdfjsTarget, 'pdf.worker.min.mjs'));

rmSync(wasmTarget, { recursive: true, force: true });
mkdirSync(wasmTarget, { recursive: true });
cpSync(qpdf, join(wasmTarget, 'qpdf.wasm'));

console.log('Copied pdf.js assets to public/pdf/pdfjs/ and qpdf.wasm to public/pdf/wasm/');
