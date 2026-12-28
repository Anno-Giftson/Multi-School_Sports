-- Phase 1: platform, tenancy, identity, public settings, and billing schema.
-- Policies live in the RLS migration so the access model is reviewable in one place.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Platform
-- ---------------------------------------------------------------------------

create table public.platform_settings (
  id boolean primary key default true check (id),
  platform_name text not null default 'District Sports' check (length(trim(platform_name)) > 0),
  support_email text not null default 'support@example.com',
  default_trial_days integer not null default 30 check (default_trial_days between 0 and 365),
  default_grace_days integer not null default 14 check (default_grace_days between 0 and 365),
  score_confirmation_hours integer not null default 48 check (score_confirmation_hours between 1 and 720),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.platform_settings is 'Singleton row (id = true) holding platform-wide defaults.';

create table public.platform_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('PLATFORM_OWNER', 'PLATFORM_SUPPORT')),
  status text not null default 'active' check (status in ('active', 'disabled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, role)
);

-- ---------------------------------------------------------------------------
-- Districts
-- ---------------------------------------------------------------------------

create table public.districts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 63),
  name text not null check (length(trim(name)) between 2 and 120),
  status text not null default 'active' check (status in ('active', 'suspended', 'archived')),
  branding jsonb not null default '{}'::jsonb check (jsonb_typeof(branding) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.district_memberships (
  id uuid primary key default gen_random_uuid(),
  district_id uuid not null references public.districts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('DISTRICT_ADMIN', 'DISTRICT_OPS', 'DISTRICT_FINANCE')),
  status text not null default 'active' check (status in ('invited', 'active', 'disabled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (district_id, user_id)
);

create index district_memberships_user_idx on public.district_memberships (user_id) where status = 'active';

-- ---------------------------------------------------------------------------
-- Schools
-- ---------------------------------------------------------------------------

create table public.schools (
  id uuid primary key default gen_random_uuid(),
  district_id uuid not null references public.districts (id) on delete restrict,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 63),
  name text not null check (length(trim(name)) between 2 and 160),
  status text not null default 'pending' check (status in ('pending', 'active', 'suspended', 'archived')),
  logo_url text,
  branding jsonb not null default '{}'::jsonb check (jsonb_typeof(branding) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (district_id, slug),
  unique (id, district_id)
);

create index schools_district_status_idx on public.schools (district_id, status);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text check (full_name is null or length(trim(full_name)) between 1 and 120),
  email text,
  phone text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.school_memberships (
  id uuid primary key default gen_random_uuid(),
  district_id uuid not null,
  school_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'invited' check (status in ('invited', 'active', 'disabled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, user_id),
  unique (id, school_id),
  foreign key (school_id, district_id) references public.schools (id, district_id) on delete cascade
);

create index school_memberships_user_idx on public.school_memberships (user_id) where status = 'active';
create index school_memberships_district_idx on public.school_memberships (district_id);

create table public.school_member_roles (
  id uuid primary key default gen_random_uuid(),
  district_id uuid not null,
  school_id uuid not null,
  membership_id uuid not null,
  role text not null check (role in ('SCHOOL_AD', 'COACH', 'NURSE', 'SUPERVISOR', 'VOLUNTEER', 'STUDENT', 'PARENT')),
  created_at timestamptz not null default now(),
  unique (membership_id, role),
  foreign key (membership_id, school_id) references public.school_memberships (id, school_id) on delete cascade,
  foreign key (school_id, district_id) references public.schools (id, district_id) on delete cascade
);

create index school_member_roles_school_role_idx on public.school_member_roles (school_id, role);

-- ---------------------------------------------------------------------------
-- Audit
-- ---------------------------------------------------------------------------

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users (id) on delete set null,
  actor_role text,
  district_id uuid references public.districts (id) on delete cascade,
  school_id uuid references public.schools (id) on delete cascade,
  action text not null check (length(trim(action)) > 0),
  entity_type text not null check (length(trim(entity_type)) > 0),
  entity_id uuid,
  before jsonb,
  after jsonb,
  reason text,
  ip text,
  user_agent text,
  created_at timestamptz not null default now()
);

create index audit_events_district_idx on public.audit_events (district_id, created_at desc);
create index audit_events_school_idx on public.audit_events (school_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Public settings
-- ---------------------------------------------------------------------------

create table public.district_public_settings (
  district_id uuid primary key references public.districts (id) on delete cascade,
  site_name text,
  logo_url text,
  primary_color text check (primary_color is null or primary_color ~* '^#[0-9a-f]{6}$'),
  secondary_color text check (secondary_color is null or secondary_color ~* '^#[0-9a-f]{6}$'),
  hero jsonb not null default '{}'::jsonb check (jsonb_typeof(hero) = 'object'),
  footer text,
  required_footer text,
  contact jsonb not null default '{}'::jsonb check (jsonb_typeof(contact) = 'object'),
  social jsonb not null default '{}'::jsonb check (jsonb_typeof(social) = 'object'),
  school_directory_visible boolean not null default true,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.school_public_settings (
  school_id uuid primary key,
  district_id uuid not null,
  display_name text,
  logo_url text,
  primary_color text check (primary_color is null or primary_color ~* '^#[0-9a-f]{6}$'),
  secondary_color text check (secondary_color is null or secondary_color ~* '^#[0-9a-f]{6}$'),
  hero jsonb not null default '{}'::jsonb check (jsonb_typeof(hero) = 'object'),
  about text,
  contact jsonb not null default '{}'::jsonb check (jsonb_typeof(contact) = 'object'),
  social jsonb not null default '{}'::jsonb check (jsonb_typeof(social) = 'object'),
  sections jsonb not null default '{}'::jsonb check (jsonb_typeof(sections) = 'object'),
  status text not null default 'draft' check (status in ('draft', 'published', 'hidden')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (school_id, district_id) references public.schools (id, district_id) on delete cascade
);

create table public.setting_locks (
  id uuid primary key default gen_random_uuid(),
  district_id uuid not null references public.districts (id) on delete cascade,
  key text not null check (key in (
    'display_name', 'logo_url', 'primary_color', 'secondary_color',
    'hero', 'about', 'contact', 'social', 'sections'
  )),
  locked boolean not null default true,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (district_id, key)
);

-- ---------------------------------------------------------------------------
-- Billing
-- ---------------------------------------------------------------------------

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9][a-z0-9_-]{1,40}$'),
  name text not null check (length(trim(name)) > 0),
  price_cents integer not null default 0 check (price_cents >= 0),
  currency text not null default 'INR' check (currency ~ '^[A-Z]{3}$'),
  interval text not null default 'month' check (interval in ('month', 'year')),
  trial_days integer not null default 30 check (trial_days between 0 and 365),
  grace_days integer not null default 14 check (grace_days between 0 and 365),
  features jsonb not null default '{}'::jsonb check (jsonb_typeof(features) = 'object'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.school_subscriptions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null unique,
  district_id uuid not null,
  plan_id uuid references public.plans (id) on delete set null,
  status text not null default 'trialing' check (status in (
    'trialing', 'active', 'past_due', 'grace', 'read_only', 'canceled'
  )),
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  grace_ends_at timestamptz,
  provider text check (provider is null or provider in ('manual', 'razorpay', 'stripe')),
  provider_customer_id text,
  provider_subscription_id text,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (school_id, district_id) references public.schools (id, district_id) on delete cascade
);

create index school_subscriptions_status_idx on public.school_subscriptions (status);

create table public.entitlements (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  district_id uuid not null,
  key text not null check (length(trim(key)) > 0),
  value jsonb not null default '{}'::jsonb,
  source text not null default 'plan' check (source in ('plan', 'override', 'manual')),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, key),
  foreign key (school_id, district_id) references public.schools (id, district_id) on delete cascade
);

create table public.billing_events (
  id uuid primary key default gen_random_uuid(),
  school_id uuid references public.schools (id) on delete set null,
  provider text not null check (length(trim(provider)) > 0),
  provider_event_id text not null unique,
  event_type text not null check (length(trim(event_type)) > 0),
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare
  target_table text;
begin
  foreach target_table in array array[
    'platform_settings', 'platform_memberships', 'districts', 'district_memberships',
    'schools', 'profiles', 'school_memberships', 'district_public_settings',
    'school_public_settings', 'setting_locks', 'plans', 'school_subscriptions', 'entitlements'
  ]
  loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
      target_table || '_set_updated_at',
      target_table
    );
  end loop;
end;
$$;

create or replace function public.reject_audit_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_events is append-only'
    using errcode = 'insufficient_privilege';
end;
$$;

create trigger audit_events_append_only
  before update or delete on public.audit_events
  for each row execute function public.reject_audit_mutation();

-- District setting locks are enforced in the database, not only in the school UI.
create or replace function public.enforce_setting_locks()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  locked_keys text[];
  changed_keys text[] := array[]::text[];
begin
  select coalesce(array_agg(l.key), array[]::text[])
    into locked_keys
  from public.setting_locks l
  where l.district_id = new.district_id
    and l.locked;

  if cardinality(locked_keys) = 0 then
    return new;
  end if;

  if 'display_name' = any(locked_keys) and new.display_name is distinct from old.display_name then
    changed_keys := array_append(changed_keys, 'display_name');
  end if;
  if 'logo_url' = any(locked_keys) and new.logo_url is distinct from old.logo_url then
    changed_keys := array_append(changed_keys, 'logo_url');
  end if;
  if 'primary_color' = any(locked_keys) and new.primary_color is distinct from old.primary_color then
    changed_keys := array_append(changed_keys, 'primary_color');
  end if;
  if 'secondary_color' = any(locked_keys) and new.secondary_color is distinct from old.secondary_color then
    changed_keys := array_append(changed_keys, 'secondary_color');
  end if;
  if 'hero' = any(locked_keys) and new.hero is distinct from old.hero then
    changed_keys := array_append(changed_keys, 'hero');
  end if;
  if 'about' = any(locked_keys) and new.about is distinct from old.about then
    changed_keys := array_append(changed_keys, 'about');
  end if;
  if 'contact' = any(locked_keys) and new.contact is distinct from old.contact then
    changed_keys := array_append(changed_keys, 'contact');
  end if;
  if 'social' = any(locked_keys) and new.social is distinct from old.social then
    changed_keys := array_append(changed_keys, 'social');
  end if;
  if 'sections' = any(locked_keys) and new.sections is distinct from old.sections then
    changed_keys := array_append(changed_keys, 'sections');
  end if;

  if cardinality(changed_keys) = 0 then
    return new;
  end if;

  if public.is_platform_owner() or public.is_district_admin(new.district_id) then
    return new;
  end if;

  raise exception 'district has locked these public fields: %', array_to_string(changed_keys, ', ')
    using errcode = 'insufficient_privilege';
end;
$$;

create trigger school_public_settings_enforce_locks
  before update on public.school_public_settings
  for each row execute function public.enforce_setting_locks();
