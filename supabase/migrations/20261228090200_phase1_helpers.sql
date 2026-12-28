-- Phase 1: authorization helpers.
-- Every helper is SECURITY DEFINER, STABLE, and pinned to an empty search_path so it cannot be
-- redirected by a caller-controlled schema. Helpers bypass RLS internally, which is what lets
-- policies ask membership questions without recursing into the tables they protect.

create or replace function public.current_user_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid();
$$;

create or replace function public.is_platform_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.platform_memberships m
    where m.user_id = (select auth.uid())
      and m.role = 'PLATFORM_OWNER'
      and m.status = 'active'
  );
$$;

create or replace function public.is_platform_support()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.platform_memberships m
    where m.user_id = (select auth.uid())
      and m.role = 'PLATFORM_SUPPORT'
      and m.status = 'active'
  );
$$;

create or replace function public.is_platform_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_platform_owner() or public.is_platform_support();
$$;

create or replace function public.is_district_member(p_district_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.district_memberships m
    where m.district_id = p_district_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
  );
$$;

create or replace function public.has_district_role(p_district_id uuid, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.district_memberships m
    where m.district_id = p_district_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and m.role = any (p_roles)
  );
$$;

create or replace function public.is_district_admin(p_district_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_district_role(p_district_id, array['DISTRICT_ADMIN']);
$$;

create or replace function public.is_district_school_member(p_district_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.school_memberships m
    where m.district_id = p_district_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
  );
$$;

create or replace function public.is_school_member(p_school_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.school_memberships m
    where m.school_id = p_school_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
  );
$$;

create or replace function public.has_school_role(p_school_id uuid, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.school_memberships m
    join public.school_member_roles r on r.membership_id = m.id
    where m.school_id = p_school_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and r.role = any (p_roles)
  );
$$;

create or replace function public.is_school_admin(p_school_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_school_role(p_school_id, array['SCHOOL_AD']);
$$;

create or replace function public.owns_membership(p_membership_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.school_memberships m
    where m.id = p_membership_id
      and m.user_id = (select auth.uid())
  );
$$;

-- A school is writable only while it is active and its subscription is not read-only/canceled.
-- No subscription row means no write access (fail closed).
create or replace function public.school_is_writable(p_school_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.schools s
    join public.school_subscriptions sub on sub.school_id = s.id
    where s.id = p_school_id
      and s.status = 'active'
      and sub.status in ('trialing', 'active', 'past_due', 'grace')
  );
$$;

-- Profile visibility: self, platform staff, a district admin of a district the person belongs to,
-- or a school AD of a school the person belongs to. Coaches and parents do not get directory access.
create or replace function public.can_view_profile(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    p_user_id = (select auth.uid())
    or public.is_platform_staff()
    or exists (
      select 1
      from public.district_memberships dm
      where dm.user_id = p_user_id
        and dm.status <> 'disabled'
        and public.is_district_admin(dm.district_id)
    )
    or exists (
      select 1
      from public.school_memberships sm
      where sm.user_id = p_user_id
        and sm.status <> 'disabled'
        and public.is_school_admin(sm.school_id)
    );
$$;

-- Append-only audit writer. The actor is always derived from the session, never from arguments.
create or replace function public.log_audit_event(
  p_action text,
  p_entity_type text,
  p_entity_id uuid default null,
  p_district_id uuid default null,
  p_school_id uuid default null,
  p_before jsonb default null,
  p_after jsonb default null,
  p_reason text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_actor_role text;
  v_id uuid;
begin
  if v_actor is null then
    raise exception 'audit events require an authenticated actor' using errcode = 'insufficient_privilege';
  end if;

  if p_district_id is not null then
    if not (
      public.is_platform_staff()
      or public.is_district_member(p_district_id)
      or public.is_district_school_member(p_district_id)
    ) then
      raise exception 'actor has no membership in district %', p_district_id using errcode = 'insufficient_privilege';
    end if;
  end if;

  if p_school_id is not null and not (
    public.is_platform_staff()
    or public.is_school_member(p_school_id)
    or (p_district_id is not null and public.is_district_member(p_district_id))
  ) then
    raise exception 'actor has no membership in school %', p_school_id using errcode = 'insufficient_privilege';
  end if;

  select coalesce(
    (select m.role from public.platform_memberships m
      where m.user_id = v_actor and m.status = 'active' order by m.role limit 1),
    (select m.role from public.district_memberships m
      where m.user_id = v_actor and m.status = 'active' order by m.role limit 1),
    (select r.role from public.school_memberships m
      join public.school_member_roles r on r.membership_id = m.id
      where m.user_id = v_actor and m.status = 'active' order by r.role limit 1)
  )
  into v_actor_role;

  insert into public.audit_events (
    actor_user_id, actor_role, district_id, school_id,
    action, entity_type, entity_id, before, after, reason
  )
  values (
    v_actor, v_actor_role, p_district_id, p_school_id,
    p_action, p_entity_type, p_entity_id, p_before, p_after, p_reason
  )
  returning id into v_id;

  return v_id;
end;
$$;

-- Helpers are not public API. Revoke from everyone, then grant the minimum.
revoke all on function public.current_user_id() from public, anon;
revoke all on function public.is_platform_owner() from public, anon;
revoke all on function public.is_platform_support() from public, anon;
revoke all on function public.is_platform_staff() from public, anon;
revoke all on function public.is_district_member(uuid) from public, anon;
revoke all on function public.has_district_role(uuid, text[]) from public, anon;
revoke all on function public.is_district_admin(uuid) from public, anon;
revoke all on function public.is_district_school_member(uuid) from public, anon;
revoke all on function public.is_school_member(uuid) from public, anon;
revoke all on function public.has_school_role(uuid, text[]) from public, anon;
revoke all on function public.is_school_admin(uuid) from public, anon;
revoke all on function public.owns_membership(uuid) from public, anon;
revoke all on function public.school_is_writable(uuid) from public, anon;
revoke all on function public.can_view_profile(uuid) from public, anon;
revoke all on function public.log_audit_event(text, text, uuid, uuid, uuid, jsonb, jsonb, text) from public, anon;

grant execute on function public.current_user_id() to authenticated;
grant execute on function public.is_platform_owner() to authenticated;
grant execute on function public.is_platform_support() to authenticated;
grant execute on function public.is_platform_staff() to authenticated;
grant execute on function public.is_district_member(uuid) to authenticated;
grant execute on function public.has_district_role(uuid, text[]) to authenticated;
grant execute on function public.is_district_admin(uuid) to authenticated;
grant execute on function public.is_district_school_member(uuid) to authenticated;
grant execute on function public.is_school_member(uuid) to authenticated;
grant execute on function public.has_school_role(uuid, text[]) to authenticated;
grant execute on function public.is_school_admin(uuid) to authenticated;
grant execute on function public.owns_membership(uuid) to authenticated;
grant execute on function public.school_is_writable(uuid) to authenticated;
grant execute on function public.can_view_profile(uuid) to authenticated;
grant execute on function public.log_audit_event(text, text, uuid, uuid, uuid, jsonb, jsonb, text) to authenticated;
