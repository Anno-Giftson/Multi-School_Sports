-- Phase 1: row-level security. Every table is deny-by-default; each policy below is the
-- complete statement of who may read or write a row. Tenant IDs from the client are never
-- trusted: access is always proven through a membership helper.

alter table public.platform_settings enable row level security;
alter table public.platform_memberships enable row level security;
alter table public.districts enable row level security;
alter table public.district_memberships enable row level security;
alter table public.schools enable row level security;
alter table public.profiles enable row level security;
alter table public.school_memberships enable row level security;
alter table public.school_member_roles enable row level security;
alter table public.audit_events enable row level security;
alter table public.district_public_settings enable row level security;
alter table public.school_public_settings enable row level security;
alter table public.setting_locks enable row level security;
alter table public.plans enable row level security;
alter table public.school_subscriptions enable row level security;
alter table public.entitlements enable row level security;
alter table public.billing_events enable row level security;

-- ---------------------------------------------------------------------------
-- Platform
-- ---------------------------------------------------------------------------

create policy platform_settings_select on public.platform_settings
  for select to authenticated
  using (public.is_platform_staff());

create policy platform_settings_update on public.platform_settings
  for update to authenticated
  using (public.is_platform_owner())
  with check (public.is_platform_owner());

create policy platform_memberships_select on public.platform_memberships
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_platform_staff());

create policy platform_memberships_insert on public.platform_memberships
  for insert to authenticated
  with check (public.is_platform_owner());

create policy platform_memberships_update on public.platform_memberships
  for update to authenticated
  using (public.is_platform_owner())
  with check (public.is_platform_owner());

create policy platform_memberships_delete on public.platform_memberships
  for delete to authenticated
  using (public.is_platform_owner());

-- ---------------------------------------------------------------------------
-- Districts
-- ---------------------------------------------------------------------------

create policy districts_select_anon on public.districts
  for select to anon
  using (status = 'active');

create policy districts_select on public.districts
  for select to authenticated
  using (status = 'active' or public.is_district_member(id) or public.is_platform_staff());

create policy districts_insert on public.districts
  for insert to authenticated
  with check (public.is_platform_owner());

create policy districts_update on public.districts
  for update to authenticated
  using (public.is_district_admin(id) or public.is_platform_owner())
  with check (public.is_district_admin(id) or public.is_platform_owner());

create policy district_memberships_select on public.district_memberships
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_district_admin(district_id) or public.is_platform_staff());

-- A district admin may manage operations and finance staff, but only the platform can mint
-- another district admin.
create policy district_memberships_insert on public.district_memberships
  for insert to authenticated
  with check (
    public.is_platform_owner()
    or (public.is_district_admin(district_id) and role in ('DISTRICT_OPS', 'DISTRICT_FINANCE'))
  );

create policy district_memberships_update on public.district_memberships
  for update to authenticated
  using (
    public.is_platform_owner()
    or (public.is_district_admin(district_id) and role in ('DISTRICT_OPS', 'DISTRICT_FINANCE'))
  )
  with check (
    public.is_platform_owner()
    or (public.is_district_admin(district_id) and role in ('DISTRICT_OPS', 'DISTRICT_FINANCE'))
  );

create policy district_memberships_delete on public.district_memberships
  for delete to authenticated
  using (
    public.is_platform_owner()
    or (public.is_district_admin(district_id) and role in ('DISTRICT_OPS', 'DISTRICT_FINANCE'))
  );

-- ---------------------------------------------------------------------------
-- Schools
-- ---------------------------------------------------------------------------

create policy schools_select_anon on public.schools
  for select to anon
  using (status = 'active');

create policy schools_select on public.schools
  for select to authenticated
  using (
    status = 'active'
    or public.is_school_member(id)
    or public.is_district_member(district_id)
    or public.is_platform_staff()
  );

create policy schools_insert on public.schools
  for insert to authenticated
  with check (public.is_district_admin(district_id) or public.is_platform_owner());

create policy schools_update on public.schools
  for update to authenticated
  using (public.is_district_admin(district_id) or public.is_platform_owner())
  with check (public.is_district_admin(district_id) or public.is_platform_owner());

create policy schools_delete on public.schools
  for delete to authenticated
  using (public.is_platform_owner());

create policy profiles_select on public.profiles
  for select to authenticated
  using (public.can_view_profile(id));

create policy profiles_insert on public.profiles
  for insert to authenticated
  with check (id = (select auth.uid()));

create policy profiles_update on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy school_memberships_select on public.school_memberships
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_school_admin(school_id)
    or public.is_district_member(district_id)
    or public.is_platform_staff()
  );

create policy school_memberships_insert on public.school_memberships
  for insert to authenticated
  with check (
    public.is_platform_owner()
    or (public.is_school_admin(school_id) and public.school_is_writable(school_id))
  );

create policy school_memberships_update on public.school_memberships
  for update to authenticated
  using (
    public.is_platform_owner()
    or (public.is_school_admin(school_id) and public.school_is_writable(school_id))
  )
  with check (
    public.is_platform_owner()
    or (public.is_school_admin(school_id) and public.school_is_writable(school_id))
  );

create policy school_memberships_delete on public.school_memberships
  for delete to authenticated
  using (
    public.is_platform_owner()
    or (public.is_school_admin(school_id) and public.school_is_writable(school_id))
  );

create policy school_member_roles_select on public.school_member_roles
  for select to authenticated
  using (
    public.owns_membership(membership_id)
    or public.is_school_admin(school_id)
    or public.is_district_member(district_id)
    or public.is_platform_staff()
  );

create policy school_member_roles_insert on public.school_member_roles
  for insert to authenticated
  with check (
    public.is_platform_owner()
    or (public.is_school_admin(school_id) and public.school_is_writable(school_id))
  );

create policy school_member_roles_update on public.school_member_roles
  for update to authenticated
  using (
    public.is_platform_owner()
    or (public.is_school_admin(school_id) and public.school_is_writable(school_id))
  )
  with check (
    public.is_platform_owner()
    or (public.is_school_admin(school_id) and public.school_is_writable(school_id))
  );

create policy school_member_roles_delete on public.school_member_roles
  for delete to authenticated
  using (
    public.is_platform_owner()
    or (public.is_school_admin(school_id) and public.school_is_writable(school_id))
  );

-- ---------------------------------------------------------------------------
-- Audit: read by scope, written only through public.log_audit_event()
-- ---------------------------------------------------------------------------

create policy audit_events_select on public.audit_events
  for select to authenticated
  using (
    public.is_platform_staff()
    or (school_id is not null and public.is_school_admin(school_id))
    or (district_id is not null and public.is_district_admin(district_id))
  );

-- ---------------------------------------------------------------------------
-- Public settings
-- ---------------------------------------------------------------------------

create policy district_public_settings_select_anon on public.district_public_settings
  for select to anon
  using (published);

create policy district_public_settings_select on public.district_public_settings
  for select to authenticated
  using (published or public.is_district_member(district_id) or public.is_platform_staff());

create policy district_public_settings_insert on public.district_public_settings
  for insert to authenticated
  with check (public.is_district_admin(district_id) or public.is_platform_owner());

create policy district_public_settings_update on public.district_public_settings
  for update to authenticated
  using (public.is_district_admin(district_id) or public.is_platform_owner())
  with check (public.is_district_admin(district_id) or public.is_platform_owner());

create policy school_public_settings_select_anon on public.school_public_settings
  for select to anon
  using (
    status = 'published'
    and exists (
      select 1 from public.schools s
      where s.id = school_public_settings.school_id and s.status = 'active'
    )
  );

create policy school_public_settings_select on public.school_public_settings
  for select to authenticated
  using (
    (
      status = 'published'
      and exists (
        select 1 from public.schools s
        where s.id = school_public_settings.school_id and s.status = 'active'
      )
    )
    or public.is_school_member(school_id)
    or public.is_district_member(district_id)
    or public.is_platform_staff()
  );

create policy school_public_settings_insert on public.school_public_settings
  for insert to authenticated
  with check (
    public.is_platform_owner()
    or public.is_district_admin(district_id)
    or (public.is_school_admin(school_id) and public.school_is_writable(school_id))
  );

create policy school_public_settings_update on public.school_public_settings
  for update to authenticated
  using (
    public.is_platform_owner()
    or public.is_district_admin(district_id)
    or (public.is_school_admin(school_id) and public.school_is_writable(school_id))
  )
  with check (
    public.is_platform_owner()
    or public.is_district_admin(district_id)
    or (public.is_school_admin(school_id) and public.school_is_writable(school_id))
  );

create policy school_public_settings_delete on public.school_public_settings
  for delete to authenticated
  using (public.is_platform_owner());

create policy setting_locks_select on public.setting_locks
  for select to authenticated
  using (
    public.is_district_member(district_id)
    or public.is_district_school_member(district_id)
    or public.is_platform_staff()
  );

create policy setting_locks_insert on public.setting_locks
  for insert to authenticated
  with check (public.is_district_admin(district_id) or public.is_platform_owner());

create policy setting_locks_update on public.setting_locks
  for update to authenticated
  using (public.is_district_admin(district_id) or public.is_platform_owner())
  with check (public.is_district_admin(district_id) or public.is_platform_owner());

create policy setting_locks_delete on public.setting_locks
  for delete to authenticated
  using (public.is_district_admin(district_id) or public.is_platform_owner());

-- ---------------------------------------------------------------------------
-- Billing
-- ---------------------------------------------------------------------------

create policy plans_select_anon on public.plans
  for select to anon
  using (active);

create policy plans_select on public.plans
  for select to authenticated
  using (active or public.is_platform_staff());

create policy plans_insert on public.plans
  for insert to authenticated
  with check (public.is_platform_owner());

create policy plans_update on public.plans
  for update to authenticated
  using (public.is_platform_owner())
  with check (public.is_platform_owner());

create policy plans_delete on public.plans
  for delete to authenticated
  using (public.is_platform_owner());

create policy school_subscriptions_select on public.school_subscriptions
  for select to authenticated
  using (
    public.is_school_admin(school_id)
    or public.has_district_role(district_id, array['DISTRICT_ADMIN', 'DISTRICT_FINANCE'])
    or public.is_platform_staff()
  );

-- Subscription state is changed by the platform (or by the payment webhook through the service
-- role), never by a school user.
create policy school_subscriptions_insert on public.school_subscriptions
  for insert to authenticated
  with check (public.is_platform_owner());

create policy school_subscriptions_update on public.school_subscriptions
  for update to authenticated
  using (public.is_platform_owner())
  with check (public.is_platform_owner());

create policy entitlements_select on public.entitlements
  for select to authenticated
  using (public.is_school_admin(school_id) or public.is_platform_staff());

create policy entitlements_insert on public.entitlements
  for insert to authenticated
  with check (public.is_platform_owner());

create policy entitlements_update on public.entitlements
  for update to authenticated
  using (public.is_platform_owner())
  with check (public.is_platform_owner());

create policy entitlements_delete on public.entitlements
  for delete to authenticated
  using (public.is_platform_owner());

create policy billing_events_select on public.billing_events
  for select to authenticated
  using (public.is_platform_staff());

-- ---------------------------------------------------------------------------
-- Table grants: revoke the Supabase defaults, then grant the minimum per table.
-- RLS decides rows; grants decide whether the verb is reachable at all.
-- ---------------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;

grant select on public.districts to anon;
grant select on public.schools to anon;
grant select on public.plans to anon;
grant select on public.district_public_settings to anon;
grant select on public.school_public_settings to anon;

grant select on public.platform_settings to authenticated;
grant update on public.platform_settings to authenticated;

grant select, insert, update, delete on public.platform_memberships to authenticated;

grant select, insert, update on public.districts to authenticated;
grant select, insert, update, delete on public.district_memberships to authenticated;

grant select, insert, update, delete on public.schools to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.school_memberships to authenticated;
grant select, insert, update, delete on public.school_member_roles to authenticated;

grant select on public.audit_events to authenticated;

grant select, insert, update on public.district_public_settings to authenticated;
grant select, insert, update, delete on public.school_public_settings to authenticated;
grant select, insert, update, delete on public.setting_locks to authenticated;

grant select, insert, update, delete on public.plans to authenticated;
grant select, insert, update on public.school_subscriptions to authenticated;
grant select, insert, update, delete on public.entitlements to authenticated;
grant select on public.billing_events to authenticated;

-- Trigger helpers are not API.
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.reject_audit_mutation() from public, anon, authenticated;
revoke all on function public.enforce_setting_locks() from public, anon, authenticated;
