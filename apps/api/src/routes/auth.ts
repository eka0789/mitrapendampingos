import { Hono } from 'hono';
import { zValidator } from '../middlewares/validate';
import { getAdminClient, getUserClient } from '../lib/supabase';
import { AppEnv } from '../types';
import { loginSchema, registerSchema } from '@mitraos/shared';
import { z } from 'zod';

export const authRoutes = new Hono<AppEnv>();

authRoutes.post('/register', zValidator('json', registerSchema), async (c) => {
  const { email, password, full_name } = (c.req as any).parsed as z.infer<typeof registerSchema>;
  const supabase = getUserClient('');
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name } } });
  if (error) return c.json({ error: { code: 'REGISTER_FAILED', message: error.message } }, 400);
  return c.json({ data: { user: data.user }, meta: { confirmation_required: !!data.session } }, 201);
});

authRoutes.post('/login', zValidator('json', loginSchema), async (c) => {
  const { email, password } = (c.req as any).parsed as z.infer<typeof loginSchema>;
  const supabase = getUserClient('');
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return c.json({ error: { code: 'LOGIN_FAILED', message: 'Email atau kata sandi salah.' } }, 401);
  return c.json({ data: { session: data.session } });
});

authRoutes.post('/logout', async (c) => {
  const token = (c.req.header('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (token) {
    const supabase = getUserClient(token);
    await supabase.auth.signOut();
  }
  return c.json({ data: { ok: true } });
});

export default authRoutes;
