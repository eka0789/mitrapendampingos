import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requireOrg, requirePermission } from '../middlewares/permission';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';

// Payment batches (api-spec §13): group several commissions into one payout run.
// Matrix §3.11: create/approve/pay = admin/org_admin; view = admin-side roles.
const paymentBatchRoutes = new Hono<AppEnv>();
paymentBatchRoutes.use('*', authMiddleware, requireOrg);

// List batches for the org (with commission counts)
paymentBatchRoutes.get('/', requirePermission('payments.manage'), async (c) => {
  const ctx = c.get('ctx');
  const { data, error } = await getAdminClient()
    .from('payment_batches')
    .select('*, commission_payments(count)')
    .eq('organization_id', ctx.orgId)
    .order('created_at', { ascending: false });
  if (error) return c.json({ error: { code: 'BATCH_LIST_FAILED', message: 'Gagal memuat batch pembayaran: ' + error.message } }, 500);
  return c.json({ data: data ?? [] });
});

// Batch detail with its payments + commissions
paymentBatchRoutes.get('/:id', requirePermission('payments.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: batch, error } = await admin
    .from('payment_batches')
    .select('*, commission_payments(*, commissions(id, type, amount, status, partner_id, umkms(nama_usaha)))')
    .eq('id', id)
    .eq('organization_id', ctx.orgId)
    .maybeSingle();
  if (error || !batch) return c.json({ error: { code: 'NOT_FOUND', message: 'Batch pembayaran tidak ditemukan.' } }, 404);
  return c.json({ data: batch });
});

// Create a batch from a set of commission ids (admin)
paymentBatchRoutes.post('/', requirePermission('payments.manage'), async (c) => {
  const ctx = c.get('ctx');
  const body = await c.req.json().catch(() => ({}));
  const commissionIds: string[] = Array.isArray(body.commission_ids) ? body.commission_ids : [];
  if (commissionIds.length === 0) return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Pilih minimal satu komisi untuk batch.' } }, 422);
  const admin = getAdminClient();

  // Only APPROVED commissions in this org can enter a batch.
  const { data: coms } = await admin
    .from('commissions')
    .select('id, amount, partner_id, status')
    .eq('organization_id', ctx.orgId)
    .eq('status', 'APPROVED')
    .in('id', commissionIds);
  const eligible = (coms ?? []) as any[];
  if (eligible.length === 0) return c.json({ error: { code: 'NO_ELIGIBLE', message: 'Tidak ada komisi berstatus APPROVED untuk dibayar.' } }, 422);

  const seq = (await admin.from('payment_batches').select('batch_number').eq('organization_id', ctx.orgId)).data ?? [];
  const batchNumber = `BATCH-${(seq.length + 1).toString().padStart(4, '0')}`;
  const totalAmount = eligible.reduce((a, com) => a + Number(com.amount), 0);

  const { data: batch, error } = await admin.from('payment_batches').insert({
    organization_id: ctx.orgId,
    name: body.name ?? `Batch pembayaran #${seq.length + 1}`,
    batch_number: batchNumber,
    status: 'DRAFT',
    total_amount: totalAmount,
    created_by: ctx.userId,
  }).select('*').single();
  if (error || !batch) return c.json({ error: { code: 'BATCH_CREATE_FAILED', message: 'Gagal membuat batch: ' + (error?.message ?? 'unknown') } }, 500);

  // Link commission payments to the batch (PENDING until approved)
  await admin.from('commission_payments').insert(
    eligible.map((com) => ({
      commission_id: com.id,
      payment_batch_id: batch.id,
      partner_id: com.partner_id,
      amount: com.amount,
      status: 'PENDING',
    })),
  );

  // Move linked commissions into PROCESSING
  await admin.from('commissions').update({ status: 'PROCESSING' }).in('id', eligible.map((com) => com.id));

  await admin.from('activity_logs').insert({
    organization_id: ctx.orgId,
    actor_type: 'user',
    actor_id: ctx.userId,
    entity_type: 'payment_batch',
    entity_id: batch.id,
    action: 'payment_batch.created',
    payload: { batch_number: batchNumber, commission_count: eligible.length, total_amount: totalAmount },
  });

  return c.json({ data: batch, meta: { commissions: eligible.length, skipped: commissionIds.length - eligible.length } }, 201);
});

// Approve a batch (admin/manager per api-spec; matrix §3.11 keeps it admin-side)
paymentBatchRoutes.post('/:id/approve', requirePermission('payments.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: batch } = await admin.from('payment_batches').select('id, status').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle();
  if (!batch) return c.json({ error: { code: 'NOT_FOUND', message: 'Batch pembayaran tidak ditemukan.' } }, 404);
  if (batch.status !== 'DRAFT') return c.json({ error: { code: 'INVALID_STATE', message: `Batch berstatus '${batch.status}' tidak dapat disetujui.` } }, 422);

  await admin.from('payment_batches').update({ status: 'PROCESSING' }).eq('id', id);
  await admin.from('commission_payments').update({ status: 'PROCESSING', approved_by: ctx.userId }).eq('payment_batch_id', id);
  return c.json({ data: { id, status: 'PROCESSING' } });
});

// Mark a batch paid (admin): pays all its commissions + earnings
paymentBatchRoutes.post('/:id/pay', requirePermission('commissions.pay'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();
  const { data: batch } = await admin.from('payment_batches').select('id, status, total_amount').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle();
  if (!batch) return c.json({ error: { code: 'NOT_FOUND', message: 'Batch pembayaran tidak ditemukan.' } }, 404);
  if (batch.status !== 'PROCESSING') return c.json({ error: { code: 'INVALID_STATE', message: `Batch berstatus '${batch.status}' belum dapat dibayar. Setujui batch terlebih dahulu.` } }, 422);

  const paidAt = new Date().toISOString();
  await admin.from('payment_batches').update({ status: 'PAID', paid_at: paidAt }).eq('id', id);
  await admin.from('commission_payments').update({ status: 'PAID', paid_by: ctx.userId, payment_date: paidAt, payment_method: body.payment_method ?? null, reference_number: body.reference_number ?? null }).eq('payment_batch_id', id);

  const { data: payments } = await admin.from('commission_payments').select('commission_id').eq('payment_batch_id', id);
  const commissionIds = (payments ?? []).map((p: any) => p.commission_id).filter(Boolean);
  if (commissionIds.length > 0) {
    await admin.from('commissions').update({ status: 'PAID', paid_at: paidAt }).in('id', commissionIds);
    await admin.from('partner_earnings').update({ status: 'PAID' }).in('commission_id', commissionIds);
  }

  await admin.from('activity_logs').insert({
    organization_id: ctx.orgId,
    actor_type: 'user',
    actor_id: ctx.userId,
    entity_type: 'payment_batch',
    entity_id: id,
    action: 'payment_batch.paid',
    payload: { commission_count: commissionIds.length, total_amount: batch.total_amount, reference_number: body.reference_number ?? null },
  });

  return c.json({ data: { id, status: 'PAID', commissions_paid: commissionIds.length } });
});

export default paymentBatchRoutes;
