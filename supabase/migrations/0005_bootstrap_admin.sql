-- ============================================================================
-- MITRAOS — Bootstrap Admin + Organization Pertama (0005)
-- ============================================================================
-- FUNGSI:
--   Menyiapkan organisasi pertama dan menautkan akun admin (Supabase Auth)
--   agar dashboard admin langsung bisa diakses setelah login.
--
-- CARA PAKAI:
--   1) Buat dulu akun pengguna via halaman register aplikasi, ATAU
--      via Supabase Dashboard > Authentication > Add user.
--      Catat email yang dipakai.
--   2) Isi nilai di blok "ISI DI SINI" di bawah (email + nama organisasi).
--   3) Jalankan script ini di Supabase Dashboard > SQL Editor.
--   4) Login dengan akun tersebut -> akses halaman /admin.
--
-- Script idempotent (aman dijalankan lebih dari sekali).
-- ============================================================================

-- ============================================================
-- ISI DI SINI (edit sesuai kebutuhan)
-- ============================================================
DO $$
DECLARE
  v_admin_email      text := 'admin@contoh.com';          -- email akun yang sudah didaftarkan
  v_org_name         text := 'PT Mahadewa Widya Sentosa'; -- nama organization pertama
  v_org_slug         text := 'mahadewa-widya-sentosa';    -- slug unik (huruf kecil, angka, '-')
  v_org_color        text := '#16697A';                   -- warna brand (opsyonal)
  v_is_platform_admin boolean := true;                    -- true = bisa kelola platform & org
  v_auth_id          uuid;
  v_org_id           uuid;
  v_admin_role       uuid;
BEGIN
  -- Opsional: buat organization bila belum ada
  SELECT id INTO v_org_id FROM public.organizations WHERE slug = v_org_slug OR name = v_org_name LIMIT 1;
  IF v_org_id IS NULL THEN
    INSERT INTO public.organizations (name, slug, primary_color)
    VALUES (v_org_name, v_org_slug, v_org_color)
    RETURNING id INTO v_org_id;
  END IF;

  -- Pastikan role organization_admin ada (seeded di 0003)
  SELECT id INTO v_admin_role FROM public.roles WHERE code = 'organization_admin';
  IF v_admin_role IS NULL THEN
    RAISE EXCEPTION 'Role organization_admin belum ada. Jalankan migration 0003 (seed_config) dulu.';
  END IF;

  -- Ambil user dari Supabase Auth berdasarkan email
  SELECT id INTO v_auth_id FROM auth.users WHERE email = v_admin_email;
  IF v_auth_id IS NULL THEN
    RAISE EXCEPTION 'Akun dengan email % tidak ditemukan. Daftarkan dulu lewat register/Add user sebelum bootstrap.', v_admin_email;
  END IF;

  -- Pastikan ada baris di public.users (sinkron dengan auth).
  -- Kasus 1: baris lama dengan email sama tapi id != auth id (dibuat middleware
  -- versi lama yang memakai UUID acak). Migrasi baris itu ke id = auth id agar
  -- RLS (id = auth.uid()) dan FK organization_users tetap konsisten.
  UPDATE public.users
     SET id = v_auth_id, full_name = coalesce(full_name, split_part(v_admin_email, '@', 1)), status = 'ACTIVE'
   WHERE email = v_admin_email AND id <> v_auth_id;

  -- Kasus 2: belum ada baris sama sekali -> insert dengan id = auth id.
  INSERT INTO public.users (id, email, full_name, status, auth_provider)
  VALUES (v_auth_id, v_admin_email, split_part(v_admin_email, '@', 1), 'ACTIVE', 'email')
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email;

  -- Buat keanggotaan organization (admin). Idempotent via unique(organization_id,user_id).
  INSERT INTO public.organization_users (organization_id, user_id, role_id, is_platform_admin, status)
  VALUES (v_org_id, v_auth_id, v_admin_role, v_is_platform_admin, 'ACTIVE')
  ON CONFLICT (organization_id, user_id)
  DO UPDATE SET role_id = EXCLUDED.role_id, is_platform_admin = EXCLUDED.is_platform_admin, status = 'ACTIVE';

  RAISE NOTICE 'Bootstrap selesai. Admin % ditautkan ke org "%" (slug %) dengan role organization_admin.', v_admin_email, v_org_name, v_org_slug;
END $$;
