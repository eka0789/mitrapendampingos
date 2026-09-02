import { Hono } from 'hono';
import { zValidator } from '../middlewares/validate';
import { getAdminClient, getUserClient } from '../lib/supabase';
import { AppEnv } from '../types';
import { loginSchema, registerSchema, forgotPasswordSchema, resetPasswordSchema } from '@mitraos/shared';
import { z } from 'zod';

export const authRoutes = new Hono<AppEnv>();

authRoutes.post('/register', zValidator('json', registerSchema), async (c) => {
  const { email, password, full_name } = (c.req as any).parsed as z.infer<typeof registerSchema>;
  const supabase = getUserClient('');
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name } } });
  if (error) return c.json({ error: { code: 'REGISTER_FAILED', message: error.message } }, 400);
  return c.json({ data: { user: data.user }, meta: { confirmation_required: !data.session } }, 201);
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

// Active profile + organizations the user can access (api-spec §2: /api/auth/me)
authRoutes.get('/me', async (c) => {
  const token = (c.req.header('authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return c.json({ error: { code: 'UNAUTHENTICATED', message: 'Sesi berakhir. Silakan masuk kembali.' } }, 401);

  const supabase = getUserClient(token);
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return c.json({ error: { code: 'INVALID_TOKEN', message: 'Token tidak valid. Silakan masuk kembali.' } }, 401);

  const admin = getAdminClient();
  const { data: memberships } = await admin
    .from('organization_users')
    .select('organization_id, is_platform_admin, roles(code), organizations(id, name, slug)')
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE');

  const { data: profile } = await admin.from('users').select('id, email, full_name, status').eq('email', user.email ?? '').maybeSingle();

  return c.json({
    data: {
      user: {
        id: user.id,
        email: user.email,
        full_name: profile?.full_name ?? (user.user_metadata as Record<string, unknown> | null)?.full_name ?? null,
        status: profile?.status ?? 'ACTIVE',
      },
      organizations: (memberships ?? []).map((m: any) => ({
        id: m.organizations?.id ?? m.organization_id,
        name: m.organizations?.name,
        slug: m.organizations?.slug,
        role: m.roles?.code ?? null,
        is_platform_admin: !!m.is_platform_admin,
      })),
    },
  });
});

// Refresh access token (api-spec §2: /api/auth/refresh)
authRoutes.post('/refresh', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const refreshToken = body.refresh_token;
  if (!refreshToken) return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Refresh token wajib diisi.' } }, 422);

  const supabase = getUserClient('');
  const { data, error } = await supabase.auth.refreshSession({ refresh_token: refreshToken });
  if (error || !data.session) {
    return c.json({ error: { code: 'REFRESH_FAILED', message: 'Sesi tidak dapat diperbarui. Silakan masuk kembali.' } }, 401);
  }
  return c.json({ data: { session: data.session } });
});

// Forgot password - send reset email
authRoutes.post('/forgot-password', zValidator('json', forgotPasswordSchema), async (c) => {
  const { email } = (c.req as any).parsed as z.infer<typeof forgotPasswordSchema>;
  const supabase = getUserClient('');
  
  // Generate reset link that points to our frontend reset password page
  const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password`;
  
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: resetUrl,
  });
  
  // Always return success to prevent email enumeration attacks
  // Even if email doesn't exist, we pretend it worked
  if (error && !error.message.includes('not found')) {
    return c.json({ error: { code: 'RESET_FAILED', message: error.message } }, 400);
  }
  
  return c.json({ 
    data: { 
      ok: true,
      message: 'Jika email terdaftar, kami telah mengirimkan tautan reset password ke email Anda.' 
    } 
  });
});

// Reset password with token
authRoutes.post('/reset-password', zValidator('json', resetPasswordSchema), async (c) => {
  const { password } = (c.req as any).parsed as z.infer<typeof resetPasswordSchema>;
  const token = (c.req.header('authorization') ?? '').replace(/^Bearer\s+/i, '');
  
  if (!token) {
    return c.json({ 
      error: { code: 'INVALID_TOKEN', message: 'Token tidak valid. Silakan minta tautan reset password baru.' } 
    }, 401);
  }
  
  const supabase = getUserClient(token);
  const { error } = await supabase.auth.updateUser({ password });
  
  if (error) {
    return c.json({ 
      error: { code: 'RESET_FAILED', message: 'Gagal mereset password. Token mungkin sudah kadaluarsa.' } 
    }, 400);
  }
  
  return c.json({ 
    data: { 
      ok: true,
      message: 'Password berhasil direset. Silakan login dengan password baru Anda.' 
    } 
  });
});

export default authRoutes;
