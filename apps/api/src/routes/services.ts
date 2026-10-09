import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requireOrg, requirePermission } from '../middlewares/permission';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';

const serviceRoutes = new Hono<AppEnv>();
serviceRoutes.use('*', authMiddleware, requireOrg);

// Catalog (read for all org members)
serviceRoutes.get('/', async (c) => {
  const ctx = c.get('ctx');
  const includeInactive = c.req.query('include_inactive') === 'true';
  const admin = getAdminClient();

  let q = admin
    .from('services')
    .select('*, service_categories(name)')
    .eq('organization_id', ctx.orgId)
    .order('name');

  if (!includeInactive) {
    q = q.eq('is_active', true);
  }

  const { data, error } = await q;
  if (error) return c.json({ error: { code: 'SERVICE_LIST_FAILED', message: 'Gagal memuat katalog: ' + error.message } }, 500);
  return c.json({ data: data ?? [] });
});

serviceRoutes.get('/categories', async (c) => {
  const ctx = c.get('ctx');
  const { data, error } = await getAdminClient()
    .from('service_categories')
    .select('*')
    .eq('organization_id', ctx.orgId)
    .eq('is_active', true)
    .order('name');
  if (error) return c.json({ error: { code: 'CAT_LIST_FAILED', message: 'Gagal memuat kategori: ' + error.message } }, 500);
  return c.json({ data: data ?? [] });
});

// Create category
serviceRoutes.post('/categories', requirePermission('services.manage'), async (c) => {
  const ctx = c.get('ctx');
  const body = await c.req.json().catch(() => ({}));
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) return c.json({ error: { code: 'INVALID_INPUT', message: 'Nama kategori wajib diisi.' } }, 400);

  const admin = getAdminClient();
  const { data: existing } = await admin
    .from('service_categories')
    .select('*')
    .eq('organization_id', ctx.orgId)
    .ilike('name', name)
    .maybeSingle();

  if (existing) return c.json({ data: existing });

  const { data, error } = await admin.from('service_categories').insert({
    organization_id: ctx.orgId,
    name,
    is_active: true,
  }).select('*').single();

  if (error) return c.json({ error: { code: 'CAT_CREATE_FAILED', message: 'Gagal menambah kategori: ' + error.message } }, 500);
  return c.json({ data }, 201);
});

// Seed default template services if catalogue is empty or user requests presets
serviceRoutes.post('/seed-defaults', requirePermission('services.manage'), async (c) => {
  const ctx = c.get('ctx');
  const admin = getAdminClient();

  const defaultPacks = [
    {
      category: 'Legalitas & Perizinan',
      services: [
        {
          name: 'Pembuatan NIB & Izin Dasar OSS RBA',
          description: 'Pendampingan penerbitan Nomor Induk Berusaha (NIB) berbasis risiko melalui portal OSS RBA.',
          price: 150000,
          process_estimate: '1-3 Hari Kerja',
          required_documents: ['KTP Pemilik', 'NPWP Pemilik', 'Data Usaha / KBLI'],
          sop: '1. Verifikasi kelengkapan KTP dan NPWP.\n2. Buat akun OSS RBA.\n3. Input profil usaha dan kode KBLI.\n4. Terbitkan dokumen NIB resmi.',
        },
        {
          name: 'Pendaftaran Hak Kekayaan Intelektual (HAKI/Merek)',
          description: 'Pengecekan penelusuran merek dan pendaftaran merek dagang UMKM ke DJKI Kemenkumham.',
          price: 500000,
          process_estimate: '7-14 Hari Kerja',
          required_documents: ['Logo / Etiket Merek', 'KTP Pemilik', 'Surat Keterangan UMKM binaan'],
          sop: '1. Cek potensi kesamaan merek di pangkalan data DJKI.\n2. Siapkan surat pernyataan kepemilikan merek.\n3. Submit pendaftaran ke DJKI.\n4. Serahkan tanda bukti permohonan ke pelaku usaha.',
        },
      ],
    },
    {
      category: 'Sertifikasi & Mutu',
      services: [
        {
          name: 'Pendampingan Sertifikasi Halal Self-Declare',
          description: 'Pendampingan proses sertifikasi halal skema self-declare melalui platform SiHalal BPJPH.',
          price: 200000,
          process_estimate: '5-10 Hari Kerja',
          required_documents: ['NIB Aktif', 'Foto Produk & Kemasan', 'Daftar Bahan & Komposisi', 'Matriks Halal Produk'],
          sop: '1. Verifikasi status kehalalan bahan baku.\n2. Verifikasi proses produksi bebas kontaminasi najis.\n3. Input pendaftaran di aplikasi SiHalal.\n4. Monitoring hingga fatwa MUI dan terbit sertifikat BPJPH.',
        },
        {
          name: 'Pengurusan Izin Edar P-IRT Dinkes',
          description: 'Pendampingan pengurusan Sertifikat Produksi Pangan Industri Rumah Tangga (SPP-IRT).',
          price: 300000,
          process_estimate: '3-7 Hari Kerja',
          required_documents: ['KTP Pemilik', 'NIB', 'Foto Tempat Produksi', 'Desain Label/Kemasan Produk'],
          sop: '1. Cek kepatuhan jenis pangan memenuhi kriteria P-IRT.\n2. Daftarkan akun SPP-IRT di OSS.\n3. Input data produk dan rancangan label.\n4. Terbitkan nomor P-IRT.',
        },
      ],
    },
    {
      category: 'Branding & Pemasaran',
      services: [
        {
          name: 'Desain Identitas Visual & Label Kemasan',
          description: 'Pembuatan desain logo profesional, label stiker kemasan, dan mockup siap cetak.',
          price: 350000,
          process_estimate: '3-5 Hari Kerja',
          required_documents: ['Foto Produk Eksisting', 'Konsep / Preferensi Warna', 'Informasi Detail Kemasan'],
          sop: '1. Diskusi arahan desain dengan pelaku usaha.\n2. Rancang 2 alternatif konsep desain.\n3. Revisi sesuai masukan pelaku usaha.\n4. Finalisasi file resolusi tinggi (PNG/PDF/vektor).',
        },
      ],
    },
    {
      category: 'Keuangan & Akuntansi',
      services: [
        {
          name: 'Penyusunan Pembukuan & Laporan Keuangan Digital',
          description: 'Pendampingan pencatatan transaksi kas, inventaris, dan laba-rugi menggunakan aplikasi SIAPIK / Excel.',
          price: 250000,
          process_estimate: '3-5 Hari Kerja',
          required_documents: ['Catatan Penjualan Harian', 'Bukti Pengeluaran & Nota Belanja', 'Daftar Aset Usaha'],
          sop: '1. Rekapitulasi nota dan transaksi mutasi kas.\n2. Pisahkan rekening pribadi dan usaha.\n3. Susun laporan laba rugi dan neraca awal.\n4. Training singkat pencatatan mandiri.',
        },
      ],
    },
  ];

  let createdCount = 0;
  for (const pack of defaultPacks) {
    // 1. Ensure category exists
    let catId: string | null = null;
    const { data: existingCat } = await admin
      .from('service_categories')
      .select('id')
      .eq('organization_id', ctx.orgId)
      .ilike('name', pack.category)
      .maybeSingle();

    if (existingCat) {
      catId = existingCat.id;
    } else {
      const { data: newCat } = await admin
        .from('service_categories')
        .insert({ organization_id: ctx.orgId, name: pack.category, is_active: true })
        .select('id')
        .single();
      catId = newCat?.id ?? null;
    }

    // 2. Insert services if not already existing by name
    for (const s of pack.services) {
      const { data: existingSvc } = await admin
        .from('services')
        .select('id')
        .eq('organization_id', ctx.orgId)
        .ilike('name', s.name)
        .maybeSingle();

      if (!existingSvc) {
        await admin.from('services').insert({
          organization_id: ctx.orgId,
          category_id: catId,
          name: s.name,
          description: s.description,
          price: s.price,
          process_estimate: s.process_estimate,
          required_documents: s.required_documents,
          sop: s.sop,
          is_active: true,
        });
        createdCount++;
      }
    }
  }

  const { data: allServices } = await admin
    .from('services')
    .select('*, service_categories(name)')
    .eq('organization_id', ctx.orgId)
    .eq('is_active', true)
    .order('name');

  return c.json({ data: allServices ?? [], createdCount }, 201);
});

// Create service
serviceRoutes.post('/', requirePermission('services.manage'), async (c) => {
  const ctx = c.get('ctx');
  const body = await c.req.json().catch(() => ({}));

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) {
    return c.json({ error: { code: 'INVALID_INPUT', message: 'Nama layanan wajib diisi.' } }, 400);
  }

  const admin = getAdminClient();
  let categoryId = body.category_id || null;

  // If user typed a new category name directly
  if (typeof body.new_category_name === 'string' && body.new_category_name.trim()) {
    const trimmedCat = body.new_category_name.trim();
    const { data: existingCat } = await admin
      .from('service_categories')
      .select('id')
      .eq('organization_id', ctx.orgId)
      .ilike('name', trimmedCat)
      .maybeSingle();

    if (existingCat) {
      categoryId = existingCat.id;
    } else {
      const { data: newCat } = await admin
        .from('service_categories')
        .insert({ organization_id: ctx.orgId, name: trimmedCat, is_active: true })
        .select('id')
        .single();
      if (newCat) categoryId = newCat.id;
    }
  }

  const priceNum = typeof body.price === 'number' ? body.price : parseFloat(body.price) || 0;
  const docs = Array.isArray(body.required_documents)
    ? body.required_documents.filter((d: any) => typeof d === 'string' && d.trim()).map((d: any) => d.trim())
    : [];

  const { data, error } = await admin.from('services').insert({
    organization_id: ctx.orgId,
    category_id: categoryId,
    name,
    description: typeof body.description === 'string' ? body.description.trim() || null : null,
    price: priceNum,
    process_estimate: typeof body.process_estimate === 'string' ? body.process_estimate.trim() || null : null,
    sop: typeof body.sop === 'string' ? body.sop.trim() || null : null,
    required_documents: docs,
    is_active: body.is_active !== undefined ? (body.is_active === true || body.is_active === 'true') : true,
  }).select('*, service_categories(name)').single();

  if (error) return c.json({ error: { code: 'SERVICE_CREATE_FAILED', message: 'Gagal menambah layanan: ' + error.message } }, 500);
  return c.json({ data }, 201);
});

// Update service (admin/org_admin)
serviceRoutes.patch('/:id', requirePermission('services.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();

  const { data: svc } = await admin.from('services').select('id').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle();
  if (!svc) return c.json({ error: { code: 'NOT_FOUND', message: 'Layanan tidak ditemukan.' } }, 404);

  const editable = ['category_id', 'name', 'description', 'price', 'process_estimate', 'sop', 'required_documents', 'is_active'];
  const patch: Record<string, unknown> = {};

  // Handle new category name in patch
  if (typeof body.new_category_name === 'string' && body.new_category_name.trim()) {
    const trimmedCat = body.new_category_name.trim();
    const { data: existingCat } = await admin
      .from('service_categories')
      .select('id')
      .eq('organization_id', ctx.orgId)
      .ilike('name', trimmedCat)
      .maybeSingle();

    if (existingCat) {
      patch['category_id'] = existingCat.id;
    } else {
      const { data: newCat } = await admin
        .from('service_categories')
        .insert({ organization_id: ctx.orgId, name: trimmedCat, is_active: true })
        .select('id')
        .single();
      if (newCat) patch['category_id'] = newCat.id;
    }
  }

  for (const k of editable) {
    if (body[k] !== undefined) {
      if (k === 'price') {
        patch[k] = typeof body[k] === 'number' ? body[k] : parseFloat(body[k]) || 0;
      } else if (k === 'required_documents') {
        patch[k] = Array.isArray(body[k])
          ? body[k].filter((d: any) => typeof d === 'string' && d.trim()).map((d: any) => d.trim())
          : [];
      } else if (k === 'name') {
        if (typeof body[k] === 'string' && body[k].trim()) patch[k] = body[k].trim();
      } else {
        patch[k] = body[k];
      }
    }
  }

  if (Object.keys(patch).length === 0) return c.json({ data: { id, noop: true } });
  patch['updated_at'] = new Date().toISOString();

  const { data, error } = await admin.from('services').update(patch).eq('id', id).select('*, service_categories(name)').single();
  if (error) return c.json({ error: { code: 'SERVICE_UPDATE_FAILED', message: 'Gagal memperbarui layanan: ' + error.message } }, 500);
  return c.json({ data });
});

// Delete or soft-delete service (admin/org_admin)
serviceRoutes.delete('/:id', requirePermission('services.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: svc } = await admin.from('services').select('id, name').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle();
  if (!svc) return c.json({ error: { code: 'NOT_FOUND', message: 'Layanan tidak ditemukan.' } }, 404);

  // Check if service is referenced in service_request_items or pks_services
  const { count: srCount } = await admin
    .from('service_request_items')
    .select('id', { count: 'exact', head: true })
    .eq('service_id', id);

  const { count: pksCount } = await admin
    .from('pks_services')
    .select('id', { count: 'exact', head: true })
    .eq('service_id', id);

  if ((srCount ?? 0) === 0 && (pksCount ?? 0) === 0) {
    const { error: delErr } = await admin.from('services').delete().eq('id', id);
    if (!delErr) {
      return c.json({ data: { id, deleted: true, hard: true } });
    }
  }

  // Soft delete if referenced in history
  await admin.from('services').update({ is_active: false }).eq('id', id);
  return c.json({ data: { id, deleted: true, soft: true, is_active: false } });
});

export default serviceRoutes;
