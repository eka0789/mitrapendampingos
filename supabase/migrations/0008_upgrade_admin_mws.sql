-- ============================================================================
-- MITRAOS — Upgrade admin@mws.com ke Platform Admin (0008)
-- ============================================================================
-- FUNGSI:
--   Upgrade akun admin@mws.com menjadi super admin dengan role organization_admin
--   dan flag is_platform_admin = true, sehingga punya akses penuh platform & org.
--
-- PREREQUISITE:
--   - Akun admin@mws.com sudah terdaftar di auth.users
--   - Organization 'mahadewa-widya-sentosa' atau 'PT Mahadewa Widya Sentosa' sudah ada
--
-- Script idempotent (aman dijalankan berkali-kali).
-- ============================================================================

DO $$
DECLARE
  v_admin_email      text := 'admin@mws.com';
  v_org_name         text := 'PT Mahadewa Widya Sentosa';
  v_org_slug         text := 'mahadewa-widya-sentosa';
  v_org_color        text := '#16697A';
  v_is_platform_admin boolean := true;  -- SUPER ADMIN flag
  v_auth_id          uuid;
  v_org_id           uuid;
  v_admin_role       uuid;
BEGIN
  -- 1. Pastikan organization ada, atau buat baru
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

  -- 2. Ambil role organization_admin (seharusnya sudah ada dari 0003_seed_config.sql)
  SELECT id INTO v_admin_role 
  FROM public.roles 
  WHERE code = 'organization_admin';
  
  IF v_admin_role IS NULL THEN
    RAISE EXCEPTION 'Role organization_admin belum ada. Jalankan migration 0003_seed_config.sql terlebih dahulu.';
  END IF;

  -- 3. Ambil user dari Supabase Auth berdasarkan email
  SELECT id INTO v_auth_id 
  FROM auth.users 
  WHERE email = v_admin_email;
  
  IF v_auth_id IS NULL THEN
    RAISE EXCEPTION 'Akun dengan email "%" tidak ditemukan di auth.users. Daftarkan akun terlebih dahulu via /register atau Supabase Dashboard.', v_admin_email;
  END IF;

  RAISE NOTICE 'Akun "%" ditemukan (auth id: %)', v_admin_email, v_auth_id;

  -- 4. Sync/update di public.users
  -- Kasus: baris lama dengan email sama tapi id beda (inkonsisten) -> update id agar sinkron
  UPDATE public.users
  SET id = v_auth_id, 
      full_name = COALESCE(full_name, 'Admin MWS'), 
      status = 'ACTIVE'
  WHERE email = v_admin_email 
    AND id <> v_auth_id;

  -- Kasus: belum ada baris sama sekali -> insert baru dengan id = auth id
  INSERT INTO public.users (id, email, full_name, status, auth_provider)
  VALUES (v_auth_id, v_admin_email, 'Admin MWS', 'ACTIVE', 'email')
  ON CONFLICT (id) DO UPDATE 
    SET email = EXCLUDED.email,
        full_name = COALESCE(public.users.full_name, EXCLUDED.full_name),
        status = 'ACTIVE';

  RAISE NOTICE 'User "%" sudah sinkron di public.users', v_admin_email;

  -- 5. Tambahkan/update membership organization dengan role organization_admin + platform flag
  INSERT INTO public.organization_users (organization_id, user_id, role_id, is_platform_admin, status)
  VALUES (v_org_id, v_auth_id, v_admin_role, v_is_platform_admin, 'ACTIVE')
  ON CONFLICT (organization_id, user_id)
  DO UPDATE SET 
    role_id = EXCLUDED.role_id, 
    is_platform_admin = EXCLUDED.is_platform_admin, 
    status = 'ACTIVE',
    updated_at = now();

  RAISE NOTICE '✅ SELESAI: Akun "%" sekarang adalah SUPER ADMIN (organization_admin + platform_admin flag) di organization "%" (slug: %)', 
    v_admin_email, v_org_name, v_org_slug;

END $$;
