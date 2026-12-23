// Cakra Week Momentum — sandbox entrypoint.
// Offline only: copies the signed bind receipt to the output directory.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const src = join(here, 'PREDICTED.json');
if (!existsSync(src)) {
  console.error('PREDICTED.json missing beside main.ts');
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });
copyFileSync(src, join(outDir, 'PREDICTED.json'));
console.log('wrote PREDICTED.json to output');
