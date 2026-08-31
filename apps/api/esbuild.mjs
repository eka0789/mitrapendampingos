// esbuild build script for the MITRAOS API.
// Bundles the Hono server (including @mitraos/shared) into a single dist/server.js
// so it can run on Node in Vercel without ESM path issues.
import { build } from 'esbuild';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)));

await build({
  entryPoints: [resolve(root, 'src/server.ts')],
  outfile: resolve(root, 'dist/server.js'),
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  sourcemap: true,
  external: [],
  tsconfig: resolve(root, 'tsconfig.json'),
  alias: {
    '@mitraos/shared': resolve(root, '../../packages/shared/src/index.ts'),
  },
});

// Emit a CJS entry too for maximum compatibility with Vercel's default start.
await build({
  entryPoints: [resolve(root, 'src/index.ts')],
  outfile: resolve(root, 'dist/index.js'),
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  sourcemap: true,
  external: [],
  tsconfig: resolve(root, 'tsconfig.json'),
  alias: {
    '@mitraos/shared': resolve(root, '../../packages/shared/src/index.ts'),
  },
});

console.log('API build completed -> dist/server.js and dist/index.js');
