// Vercel Function entry for the Hono API (serverless).
// Imports the esbuild bundle (single-file) so there are no relative-ESM resolution issues.
import { app } from '../dist/index.js';

export default app.fetch;

export const config = {
  runtime: 'nodejs',
};
