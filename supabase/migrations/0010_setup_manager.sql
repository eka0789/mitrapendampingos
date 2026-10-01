-- ============================================================================
-- MITRAOS — Setup Manager Account - 0010
-- ============================================================================
-- FUNGSI:
--   Membuat akun manager dengan role 'manager' (7 permissions).
--   Manager punya akses: reports, approval komisi, PKS, partner approval,
--   tapi tidak bisa create/edit UMKM atau bayar komisi.
--
-- PREREQUISITE:
--   - Daftarkan akun manager@mws.com via /register atau Supabase Dashboard dulu
--
-- Script idempotent (aman dijalankan berkali-kali).
-- ============================================================================

DO $$
DECLARE
  v_manager_email     text := 'manager@mws.com';
  v_org_name          text := 'PT Mahadewa Widya Sentosa';
  v_org_slug          text := 'mahadewa-widya-sentosa';
  v_org_color         text := '#16697A';
  v_is_platform_admin boolean := false;  -- Manager tidak butuh platform flag
  v_auth_id           uuid;
  v_org_id            uuid;
  v_manager_role      uuid;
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

  -- 2. Ambil role manager (7 permissions: view + approval)
  SELECT id INTO v_manager_role 
  FROM public.roles 
  WHERE code = 'manager';
  
  IF v_manager_role IS NULL THEN
    RAISE EXCEPTION 'Role manager belum ada. Jalankan migration 0003_seed_config.sql terlebih dahulu.';
  END IF;

  -- 3. Ambil user dari Supabase Auth
  SELECT id INTO v_auth_id 
  FROM auth.users 
  WHERE email = v_manager_email;
  
  IF v_auth_id IS NULL THEN
    RAISE EXCEPTION 'Akun dengan email "%" tidak ditemukan. Daftarkan akun dulu via /register atau Supabase Dashboard > Authentication > Add user.', v_manager_email;
  END IF;

  RAISE NOTICE 'Akun "%" ditemukan (auth id: %)', v_manager_email, v_auth_id;

  -- 4. Sync ke public.users
  UPDATE public.users
  SET id = v_auth_id, 
      full_name = COALESCE(full_name, 'Manager'), 
      status = 'ACTIVE'
  WHERE email = v_manager_email 
    AND id <> v_auth_id;

  INSERT INTO public.users (id, email, full_name, status, auth_provider)
  VALUES (v_auth_id, v_manager_email, 'Manager', 'ACTIVE', 'email')
  ON CONFLICT (id) DO UPDATE 
    SET email = EXCLUDED.email,
        full_name = COALESCE(public.users.full_name, EXCLUDED.full_name),
        status = 'ACTIVE';

  RAISE NOTICE 'User "%" sudah sinkron di public.users', v_manager_email;

  -- 5. Set membership dengan role MANAGER
  INSERT INTO public.organization_users (organization_id, user_id, role_id, is_platform_admin, status)
  VALUES (v_org_id, v_auth_id, v_manager_role, v_is_platform_admin, 'ACTIVE')
  ON CONFLICT (organization_id, user_id)
  DO UPDATE SET 
    role_id = EXCLUDED.role_id, 
    is_platform_admin = EXCLUDED.is_platform_admin, 
    status = 'ACTIVE',
    updated_at = now();

  RAISE NOTICE '✅ SELESAI: Akun "%" sekarang adalah MANAGER dengan 7 permissions', v_manager_email;
  RAISE NOTICE 'Permissions: reports.view, umkms.view_all, commissions.approve, commissions.reversal, pks.manage, partners.approve, service_requests.verify';
  RAISE NOTICE 'Login credentials: % / (password yang didaftarkan)', v_manager_email;
  RAISE NOTICE 'Organization: % (slug: %)', v_org_name, v_org_slug;

END $$;
