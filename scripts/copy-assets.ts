// Copies runtime assets into public/ before each build so they are served from our own routes (no CDN):
// - pdf.js worker, standard fonts and wasm decoders -> public/pdf/pdfjs/
// - qpdf.wasm (encrypt/decrypt tools) -> public/pdf/wasm/qpdf.wasm
// - Tesseract.js worker, LSTM wasm cores and English traineddata -> public/pdf/tesseract/
// All three folders are gitignored.
import { cpSync, existsSync, mkdirSync, realpathSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

const root = process.cwd();
// pnpm links tesseract.js-core next to the real tesseract.js folder, so resolve from the real path.
const tesseractPkg = join(realpathSync(resolve(root, 'node_modules', 'tesseract.js')), 'package.json');
const fromTesseract = createRequire(tesseractPkg);

const pdfjs = resolve(root, 'node_modules', 'pdfjs-dist');
const qpdf = resolve(root, 'node_modules', '@neslinesli93', 'qpdf-wasm', 'dist', 'qpdf.wasm');
const tesseractWorker = resolve(root, 'node_modules', 'tesseract.js', 'dist', 'worker.min.js');
const tesseractCoreDir = dirname(fromTesseract.resolve('tesseract.js-core/package.json'));
const tesseractEng = resolve(
  root,
  'node_modules',
  '@tesseract.js-data',
  'eng',
  '4.0.0_best_int',
  'eng.traineddata.gz',
);

const pdfjsTarget = resolve(root, 'public', 'pdf', 'pdfjs');
const wasmTarget = resolve(root, 'public', 'pdf', 'wasm');
const tessTarget = resolve(root, 'public', 'pdf', 'tesseract');

for (const required of [pdfjs, qpdf, tesseractWorker, tesseractCoreDir, tesseractEng]) {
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

rmSync(tessTarget, { recursive: true, force: true });
mkdirSync(join(tessTarget, 'core'), { recursive: true });
mkdirSync(join(tessTarget, 'lang'), { recursive: true });
cpSync(tesseractWorker, join(tessTarget, 'worker.min.js'));
for (const coreFile of [
  'tesseract-core-lstm.wasm.js',
  'tesseract-core-simd-lstm.wasm.js',
  'tesseract-core-relaxedsimd-lstm.wasm.js',
]) {
  cpSync(join(tesseractCoreDir, coreFile), join(tessTarget, 'core', coreFile));
}
cpSync(tesseractEng, join(tessTarget, 'lang', 'eng.traineddata.gz'));

console.log(
  'Copied pdf.js assets to public/pdf/pdfjs/, qpdf.wasm to public/pdf/wasm/, and tesseract assets to public/pdf/tesseract/',
);
