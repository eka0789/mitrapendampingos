// Vercel Function entry for the Hono API (serverless).
// Exports a fetch-style handler so Vercel uses the Web API signature
// (default-export is treated as Node-style (req, res) and returns are ignored).
import { app } from '../dist/index.js';

export const config = {
  runtime: 'nodejs',
};

export async function fetch(request: Request): Promise<Response> {
  return app.fetch(request);
}
