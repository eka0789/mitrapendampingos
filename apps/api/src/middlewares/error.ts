import { Context, Next } from 'hono';
import { ZodError } from 'zod';
import { AppEnv } from '../types';

export function errorHandler(err: unknown, c: Context<AppEnv>) {
  if (err instanceof ZodError) {
    const first = err.errors[0];
    return c.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: first?.message ?? 'Data tidak valid.',
          issues: err.errors,
        },
      },
      422,
    );
  }
  const msg = (err as Error)?.message ?? 'Terjadi kesalahan di server. Silakan coba lagi.';
  return c.json({ error: { code: 'INTERNAL_ERROR', message: msg } }, 500);
}

export async function notFound(c: Context<AppEnv>) {
  return c.json({ error: { code: 'NOT_FOUND', message: 'Halaman atau data tidak ditemukan.' } }, 404);
}

export async function logger(c: Context<AppEnv>, next: Next) {
  const start = Date.now();
  await next();
  const ms = Date.now() - start;
  const cfg = (c.req as any).routeConfig;
  console.log(`[api] ${c.req.method} ${cfg ?? c.req.path} ${c.res.status} ${ms}ms`);
}
