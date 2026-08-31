import 'dotenv/config';
import { serve } from '@hono/node-server';
import { app } from './index';

const port = Number(process.env.PORT) || 3001;
console.log(`MITRAOS API listening on http://localhost:${port}`);

serve({ fetch: app.fetch, port });
