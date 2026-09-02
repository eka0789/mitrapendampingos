-- ============================================================================
-- MITRAOS — Setup Super Admin (Platform Admin) - 0009
-- ============================================================================
-- FUNGSI:
--   Membuat akun super admin dengan role platform_admin (SEMUA permissions).
--   Berbeda dengan organization_admin, platform_admin punya akses penuh
--   termasuk platform.manage untuk kelola multi-org di level platform.
--
-- PREREQUISITE:
--   - Daftarkan akun superadmin@mws.com via /register atau Supabase Dashboard dulu
--
-- Script idempotent (aman dijalankan berkali-kali).
-- ============================================================================

DO $$
DECLARE
  v_admin_email       text := 'superadmin@mws.com';
  v_org_name          text := 'PT Mahadewa Widya Sentosa';
  v_org_slug          text := 'mahadewa-widya-sentosa';
  v_org_color         text := '#16697A';
  v_is_platform_admin boolean := true;  -- Platform-level admin flag
  v_auth_id           uuid;
  v_org_id            uuid;
  v_platform_role     uuid;
BEGIN
  -- 1. Pastikan organization ada
  SELECT id INTO v_org_id 
  FROM public.organizations 
  WHERE slug = v_org_slug OR name = v_org_name 
  LIMIT 1;
  
  IF v_org_id IS NULL THEN
    INSERT INTO public.organizations (name, slug, primary_color)
    VALUES (v_org_name, v_org_slug, v_org_color)
    RETURNING id INTO v_org_id;
    RAISE NOTICE 'Organization "%" (slug: %) dibuat baru', v_org_name, v_org_slug;
  ELSE
    RAISE NOTICE 'Organization "%" sudah ada (id: %)', v_org_name, v_org_id;
  END IF;

  -- 2. Ambil role platform_admin (33 permissions - termasuk platform.manage)
  SELECT id INTO v_platform_role 
  FROM public.roles 
  WHERE code = 'platform_admin';
  
  IF v_platform_role IS NULL THEN
    RAISE EXCEPTION 'Role platform_admin belum ada. Jalankan migration 0003_seed_config.sql terlebih dahulu.';
  END IF;

  -- 3. Ambil user dari Supabase Auth
  SELECT id INTO v_auth_id 
  FROM auth.users 
  WHERE email = v_admin_email;
  
  IF v_auth_id IS NULL THEN
    RAISE EXCEPTION 'Akun dengan email "%" tidak ditemukan. Daftarkan akun dulu via /register atau Supabase Dashboard > Authentication > Add user.', v_admin_email;
  END IF;

  RAISE NOTICE 'Akun "%" ditemukan (auth id: %)', v_admin_email, v_auth_id;

  -- 4. Sync ke public.users
  UPDATE public.users
  SET id = v_auth_id, 
      full_name = COALESCE(full_name, 'Super Admin'), 
      status = 'ACTIVE'
  WHERE email = v_admin_email 
    AND id <> v_auth_id;

  INSERT INTO public.users (id, email, full_name, status, auth_provider)
  VALUES (v_auth_id, v_admin_email, 'Super Admin', 'ACTIVE', 'email')
  ON CONFLICT (id) DO UPDATE 
    SET email = EXCLUDED.email,
        full_name = COALESCE(public.users.full_name, EXCLUDED.full_name),
        status = 'ACTIVE';

  RAISE NOTICE 'User "%" sudah sinkron di public.users', v_admin_email;

  -- 5. Set membership dengan role PLATFORM_ADMIN + platform flag
  INSERT INTO public.organization_users (organization_id, user_id, role_id, is_platform_admin, status)
  VALUES (v_org_id, v_auth_id, v_platform_role, v_is_platform_admin, 'ACTIVE')
  ON CONFLICT (organization_id, user_id)
  DO UPDATE SET 
    role_id = EXCLUDED.role_id, 
    is_platform_admin = EXCLUDED.is_platform_admin, 
    status = 'ACTIVE',
    updated_at = now();

  RAISE NOTICE '✅ SELESAI: Akun "%" sekarang adalah SUPER ADMIN (platform_admin) dengan 33 permissions termasuk platform.manage', v_admin_email;
  RAISE NOTICE 'Login credentials: % / (password yang didaftarkan)', v_admin_email;
  RAISE NOTICE 'Organization: % (slug: %)', v_org_name, v_org_slug;

END $$;
