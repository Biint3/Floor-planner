// Copies the OCR engine (tesseract.js worker + WASM core) and the Danish language model from
// node_modules into public/ocr, so the app reads plan labels fully offline without any CDN.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const out = join(dirname(new URL(import.meta.url).pathname), '..', 'public', 'ocr');
mkdirSync(out, { recursive: true });
const pkgDir = (name) => dirname(require.resolve(`${name}/package.json`));

const files = [
  [join(pkgDir('tesseract.js'), 'dist', 'worker.min.js'), 'worker.min.js'],
  ...['tesseract-core-lstm', 'tesseract-core-simd-lstm', 'tesseract-core-relaxedsimd-lstm']
    .map((f) => [join(pkgDir('tesseract.js-core'), `${f}.wasm.js`), `${f}.wasm.js`]),
  [join(pkgDir('@tesseract.js-data/dan'), '4.0.0_best_int', 'dan.traineddata.gz'), 'dan.traineddata.gz'],
];
for (const [src, name] of files) {
  const dst = join(out, name);
  if (!existsSync(dst)) copyFileSync(src, dst);
}
console.log(`OCR assets ready in ${out}`);
