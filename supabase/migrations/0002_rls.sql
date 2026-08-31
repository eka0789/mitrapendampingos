-- MITRAOS — RLS policies
-- Enable per-row security and define access policies keyed on auth.uid().

-- ============================================================
-- Helper: role(s) of current user within an organization
-- ============================================================
create or replace function current_role_codes(org_uuid uuid)
returns text[] language sql stable security definer as $$
  select coalesce(array_agg(r.code), '{}'::text[])
  from organization_users ou
  join roles r on r.id = ou.role_id
  where ou.user_id = auth.uid()
    and ou.organization_id = org_uuid
    and ou.status = 'ACTIVE';
$$;

create or replace function has_org_permission(org_uuid uuid, perm_code text)
returns boolean language sql stable security definer as $$
  select exists (
    select 1
    from organization_users ou
    join roles r on r.id = ou.role_id
    join role_permissions rp on rp.role_id = r.id
    join permissions p on p.id = rp.permission_id
    where ou.user_id = auth.uid()
      and ou.organization_id = org_uuid
      and ou.status = 'ACTIVE'
      and p.code = perm_code
  );
$$;

create or replace function is_platform_admin()
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from organization_users ou
    where ou.user_id = auth.uid() and ou.is_platform_admin = true
  );
$$;

create or replace function current_partner_id(org_uuid uuid)
returns uuid language sql stable security definer as $$
  -- User (as a human account) may not map to a partner row directly;
  -- this returns a candidate: a partner whose email matches the user email and is in the org.
  select p.id from partners p
  join users u on u.email = p.email
  where p.organization_id = org_uuid and u.id = auth.uid() and p.deleted_at is null
  limit 1;
$$;

-- Users to whom we reference: a new user may have no row in users yet (Supabase Auth only).
-- Seed/signup flow ensures a users row exists.

-- ============================================================
-- Enable RLS
-- ============================================================
alter table organizations enable row level security;
alter table organization_settings enable row level security;
alter table users enable row level security;
alter table organization_users enable row level security;
alter table role_permissions enable row level security;
alter table partners enable row level security;
alter table partner_types enable row level security;
alter table partner_agreements enable row level security;
alter table partner_trainings enable row level security;
alter table umkms enable row level security;
alter table umkm_assessments enable row level security;
alter table umkm_needs enable row level security;
alter table leads enable row level security;
alter table follow_ups enable row level security;
alter table service_categories enable row level security;
alter table services enable row level security;
alter table service_requests enable row level security;
alter table service_request_items enable row level security;
alter table service_status_history enable row level security;
alter table assignments enable row level security;
alter table service_progress enable row level security;
alter table tasks enable row level security;
alter table activity_logs enable row level security;
alter table audit_logs enable row level security;
alter table pkss enable row level security;
alter table pks_parties enable row level security;
alter table pks_scope enable row level security;
alter table pks_services enable row level security;
alter table pks_renewals enable row level security;
alter table commission_rules enable row level security;
alter table commission_rule_versions enable row level security;
alter table commissions enable row level security;
alter table payment_batches enable row level security;
alter table commission_payments enable row level security;
alter table partner_earnings enable row level security;
alter table documents enable row level security;
alter table notifications enable row level security;
alter table knowledge_articles enable row level security;
alter table marketing_materials enable row level security;
alter table communication_templates enable row level security;

-- Platform admin can read/write everything (cross-organization).
create or replace function is_in_org(org_uuid uuid)
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from organization_users ou
    where ou.user_id = auth.uid()
      and ou.organization_id = org_uuid
      and ou.status = 'ACTIVE'
  ) or is_platform_admin();
$$;

-- ============================================================
-- Policies (organization-scoped resource)
-- ============================================================

-- organizations: a user who is a member can read; platform can read/write.
create policy "org_select_member" on organizations for select
  using (is_in_org(id));
create policy "org_write_platform_or_org_admin" on organizations for insert with check (is_platform_admin());
create policy "org_update_platform_or_admin" on organizations for update
  using (is_platform_admin() or has_org_permission(id, 'organization.manage'));

-- organization_settings
create policy "settings_select_member" on organization_settings for select
  using (is_in_org(organization_id));
create policy "settings_write" on organization_settings for all
  using (is_platform_admin() or has_org_permission(organization_id, 'organization.manage'));

-- partner_types: read for members; write for platform admin
create policy "partner_types_select" on partner_types for select
  using (true);
create policy "partner_types_write" on partner_types for all
  using (is_platform_admin());

-- users: user can read/write own row; platform sees all.
create policy "users_select_self" on users for select
  using (id = auth.uid() or is_platform_admin());
create policy "users_update_self" on users for update
  using (id = auth.uid());

-- organization_users: read/write for org admins and platform.
create policy "org_users_read" on organization_users for select
  using (user_id = auth.uid() or is_in_org(organization_id));
create policy "org_users_write" on organization_users for all
  using (is_platform_admin() or has_org_permission(organization_id, 'organization.manage'));

-- role_permissions (internal)
create policy "role_permissions_read" on role_permissions for select using (true);
create policy "role_permissions_write" on role_permissions for all using (is_platform_admin());

-- ============================================================
-- Partners
-- ============================================================
create policy "partners_select" on partners for select
  using (
    is_platform_admin()
    or is_in_org(organization_id)
    or (current_partner_id(organization_id) = id)
  );
create policy "partners_insert" on partners for insert
  with check (
    is_platform_admin()
    or is_in_org(organization_id)
    or (auth.uid() = created_by)
  );
create policy "partners_update" on partners for update
  using (
    is_platform_admin()
    or has_org_permission(organization_id, 'partners.approve')
    or (current_partner_id(organization_id) = id)  -- self update (onboarding)
  );
create policy "partners_delete" on partners for update
  using (is_platform_admin() or has_org_permission(organization_id, 'partners.approve'))
  with check (deleted_at is not null);

-- partner_agreements
create policy "part_agr_select" on partner_agreements for select
  using (is_platform_admin() or is_in_org(organization_id) or current_partner_id(organization_id) = partner_id);
create policy "part_agr_write" on partner_agreements for all
  using (is_platform_admin() or has_org_permission(organization_id, 'partners.approve'));

-- partner_trainings
create policy "part_tr_select" on partner_trainings for select
  using (is_platform_admin() or is_in_org(organization_id) or current_partner_id(organization_id) = partner_id);
create policy "part_tr_write" on partner_trainings for all
  using (is_platform_admin() or is_in_org(organization_id) or current_partner_id(organization_id) = partner_id);

-- ============================================================
-- UMKM
-- ============================================================
create policy "umkms_select" on umkms for select
  using (
    is_platform_admin()
    or is_in_org(organization_id)
    or (owner_partner_id is not null and current_partner_id(organization_id) = owner_partner_id)
  );
create policy "umkms_insert" on umkms for insert
  with check (
    is_platform_admin()
    or is_in_org(organization_id)
    or (owner_partner_id is not null and current_partner_id(organization_id) = owner_partner_id)
  );
create policy "umkms_update" on umkms for update
  using (
    is_platform_admin()
    or has_org_permission(organization_id, 'umkms.update')
    or (owner_partner_id is not null and current_partner_id(organization_id) = owner_partner_id)
  );
create policy "umkms_soft_delete" on umkms for update
  using (is_platform_admin() or has_org_permission(organization_id, 'umkms.delete'))
  with check (deleted_at is not null);

create policy "assess_select" on umkm_assessments for select
  using (is_platform_admin() or is_in_org(umkms_org(umkm_id)) or partner_id = current_partner_id(umkms_org(umkm_id)));
create policy "assess_write" on umkm_assessments for all
  using (is_platform_admin() or is_in_org(umkms_org(umkm_id)));

create or replace function umkms_org(umkm_uuid uuid) returns uuid language sql stable as $$
  select organization_id from umkms where id = umkm_uuid;
$$;

create policy "needs_select" on umkm_needs for select
  using (is_platform_admin() or is_in_org(umkms_org(umkm_id)));
create policy "needs_write" on umkm_needs for all
  using (is_platform_admin() or is_in_org(umkms_org(umkm_id)));

create policy "leads_select" on leads for select
  using (is_platform_admin() or is_in_org(organization_id) or current_partner_id(organization_id) = partner_id);
create policy "leads_write" on leads for all
  using (is_platform_admin() or is_in_org(organization_id));

-- follow_ups
create policy "follow_select" on follow_ups for select
  using (is_platform_admin() or is_in_org(organization_id) or current_partner_id(organization_id) = partner_id);
create policy "follow_write" on follow_ups for all
  using (is_platform_admin() or is_in_org(organization_id));

-- ============================================================
-- Services
-- ============================================================
create policy "services_select" on services for select
  using (is_platform_admin() or is_in_org(organization_id));
create policy "services_write" on services for all
  using (is_platform_admin() or has_org_permission(organization_id, 'services.manage'));
create policy "svc_cat_select" on service_categories for select
  using (is_platform_admin() or is_in_org(organization_id));
create policy "svc_cat_write" on service_categories for all
  using (is_platform_admin() or has_org_permission(organization_id, 'services.manage'));

-- ============================================================
-- Service requests
-- ============================================================
create policy "sr_select" on service_requests for select
  using (is_platform_admin() or is_in_org(organization_id) or current_partner_id(organization_id) = partner_id);
create policy "sr_insert" on service_requests for insert
  with check (is_platform_admin() or is_in_org(organization_id) or current_partner_id(organization_id) = partner_id);
create policy "sr_update" on service_requests for update
  using (is_platform_admin() or is_in_org(organization_id) or current_partner_id(organization_id) = partner_id);

create policy "sr_items_select" on service_request_items for select using (true);
create policy "sr_items_write" on service_request_items for all using (true);

create policy "sr_hist_read" on service_status_history for select using (true);
create policy "sr_hist_write" on service_status_history for all using (true);

-- ============================================================
-- Assignments / Progress / Tasks / Activity
-- ============================================================
create policy "assign_select" on assignments for select
  using (is_platform_admin() or is_in_org(assignment_org(service_request_id)));
create policy "assign_write" on assignments for all
  using (is_platform_admin() or is_in_org(assignment_org(service_request_id)));

create or replace function assignment_org(sr_uuid uuid) returns uuid language sql stable as $$
  select organization_id from service_requests where id = sr_uuid;
$$;

create policy "prog_select" on service_progress for select using (true);
create policy "prog_write" on service_progress for all using (true);

create policy "tasks_select" on tasks for select using (true);
create policy "tasks_write" on tasks for all using (true);

create policy "act_select" on activity_logs for select
  using (is_platform_admin() or is_in_org(organization_id));
create policy "act_write" on activity_logs for insert with check (true);

create policy "audit_select" on audit_logs for select
  using (is_platform_admin() or has_org_permission(organization_id, 'audit.view'));

-- ============================================================
-- PKS
-- ============================================================
create policy "pks_select" on pkss for select
  using (is_platform_admin() or is_in_org(organization_id));
create policy "pks_write" on pkss for all
  using (is_platform_admin() or is_in_org(organization_id));

create policy "pks_parties_select" on pks_parties for select using (true);
create policy "pks_parties_write" on pks_parties for all using (true);
create policy "pks_scope_select" on pks_scope for select using (true);
create policy "pks_scope_write" on pks_scope for all using (true);
create policy "pks_svc_select" on pks_services for select using (true);
create policy "pks_svc_write" on pks_services for all using (true);
create policy "pks_renew_select" on pks_renewals for select using (true);
create policy "pks_renew_write" on pks_renewals for all using (true);

-- ============================================================
-- Commission
-- ============================================================
create policy "com_rule_select" on commission_rules for select
  using (is_platform_admin() or is_in_org(organization_id));
create policy "com_rule_write" on commission_rules for all
  using (is_platform_admin() or has_org_permission(organization_id, 'commission_rules.manage'));
create policy "com_rule_ver_select" on commission_rule_versions for select using (true);
create policy "com_rule_ver_write" on commission_rule_versions for all using (true);

create policy "com_select" on commissions for select
  using (is_platform_admin() or is_in_org(organization_id) or current_partner_id(organization_id) = partner_id);
create policy "com_write" on commissions for all
  using (is_platform_admin() or is_in_org(organization_id));

create policy "pay_batch_select" on payment_batches for select
  using (is_platform_admin() or is_in_org(organization_id));
create policy "pay_batch_write" on payment_batches for all
  using (is_platform_admin() or has_org_permission(organization_id, 'payments.manage'));

create policy "com_pay_select" on commission_payments for select
  using (is_platform_admin() or is_in_org(organization_id) or current_partner_id(organization_id) = partner_id);
create policy "com_pay_write" on commission_payments for all
  using (is_platform_admin() or is_in_org(organization_id));

create policy "earn_select" on partner_earnings for select
  using (is_platform_admin() or is_in_org(organization_id) or current_partner_id(organization_id) = partner_id);
create policy "earn_write" on partner_earnings for all
  using (is_platform_admin() or is_in_org(organization_id));

-- ============================================================
-- Documents, notifications, knowledge, templates
-- ============================================================
create policy "doc_select" on documents for select
  using (is_platform_admin() or is_in_org(organization_id) or uploader_partner_id = current_partner_id(organization_id));
create policy "doc_write" on documents for all
  using (is_platform_admin() or is_in_org(organization_id) or uploader_partner_id = current_partner_id(organization_id));

create policy "notif_select" on notifications for select
  using (user_id = auth.uid() or partner_id = current_partner_id(organization_id));
create policy "notif_write" on notifications for insert with check (true);

create policy "know_select" on knowledge_articles for select
  using (is_platform_admin() or is_in_org(organization_id));
create policy "know_write" on knowledge_articles for all
  using (is_platform_admin() or has_org_permission(organization_id, 'knowledge.manage'));

create policy "mat_select" on marketing_materials for select
  using (is_platform_admin() or is_in_org(organization_id));
create policy "mat_write" on marketing_materials for all
  using (is_platform_admin() or has_org_permission(organization_id, 'knowledge.manage'));

create policy "comm_temp_select" on communication_templates for select
  using (is_platform_admin() or is_in_org(organization_id));
create policy "comm_temp_write" on communication_templates for all
  using (is_platform_admin() or has_org_permission(organization_id, 'templates.manage'));
