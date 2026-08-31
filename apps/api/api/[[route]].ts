// Vercel Function entry for the Hono API (serverless).
// Exposes the Hono app.fetch as the default handler so Vercel routes /api/* to it.
import { app } from '../src/index';

export default app.fetch;
export const config = {
  runtime: 'nodejs20.x',
};
