import { Hono } from 'hono';
import { ZodError } from 'zod';
import { Context } from 'hono';
import { AppEnv } from '../types';

// zValidator-like helper: parses c.req.json() against a schema (body source).
// Signature accepted as ('json', schema) for compatibility.
export function zValidator<T>(source: string, schema: { safeParse(data: unknown): { success: boolean; data?: T; error?: ZodError } }) {
  return async (c: Context<AppEnv>, next: () => Promise<void>) => {
    const body = await c.req.json().catch(() => ({}));
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      const first = parsed.error?.errors?.[0];
      return c.json(
        { error: { code: 'VALIDATION_ERROR', message: first?.message ?? 'Data tidak valid.', issues: parsed.error?.errors } },
        422,
      );
    }
    (c.req as any).parsed = parsed.data;
    await next();
  };
}
