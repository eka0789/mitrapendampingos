import { build } from 'esbuild';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)));

await build({
  entryPoints: [resolve(root, 'src/index.ts')],
  outfile: resolve(root, 'dist/index.js'),
  bundle: true,
  platform: 'neutral',
  target: 'es2020',
  format: 'esm',
  sourcemap: true,
  external: ['zod'],
  tsconfig: resolve(root, 'tsconfig.build.json'),
});
console.log('shared build completed -> dist/index.js');
