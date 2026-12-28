-- Development seed: one district, two schools, and the accounts needed to exercise the
-- permission matrix. Demo password for every account: Passw0rd!demo
-- Never load this file into production.

insert into public.platform_settings (id, platform_name, support_email)
values (true, 'Riverside District Sports', 'support@example.test')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Auth users
-- ---------------------------------------------------------------------------

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  confirmation_token, recovery_token, email_change, email_change_token_new,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
select
  '00000000-0000-0000-0000-000000000000',
  seed.id,
  'authenticated',
  'authenticated',
  seed.email,
  extensions.crypt('Passw0rd!demo', extensions.gen_salt('bf')),
  now(),
  '', '', '', '',
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('full_name', seed.full_name),
  now(),
  now()
from (values
  ('11111111-1111-4111-8111-111111111111'::uuid, 'owner@platform.test', 'Platform Owner'),
  ('22222222-2222-4222-8222-222222222222'::uuid, 'district.admin@riverside.test', 'Dana District'),
  ('22222222-2222-4222-8222-222222222223'::uuid, 'district.ops@riverside.test', 'Omar Ops'),
  ('22222222-2222-4222-8222-222222222224'::uuid, 'district.finance@riverside.test', 'Fiona Finance'),
  ('33333333-3333-4333-8333-333333333333'::uuid, 'ad@northfield.test', 'Nora Northfield'),
  ('44444444-4444-4444-8444-444444444444'::uuid, 'coach@northfield.test', 'Chris Coach'),
  ('55555555-5555-4555-8555-555555555555'::uuid, 'parent@example.test', 'Priya Parent'),
  ('66666666-6666-4666-8666-666666666666'::uuid, 'ad@southfield.test', 'Sam Southfield')
) as seed(id, email, full_name)
on conflict (id) do nothing;

insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select
  seed.id,
  seed.id::text,
  seed.id,
  jsonb_build_object('sub', seed.id::text, 'email', seed.email, 'email_verified', true),
  'email',
  now(),
  now(),
  now()
from (values
  ('11111111-1111-4111-8111-111111111111'::uuid, 'owner@platform.test'),
  ('22222222-2222-4222-8222-222222222222'::uuid, 'district.admin@riverside.test'),
  ('22222222-2222-4222-8222-222222222223'::uuid, 'district.ops@riverside.test'),
  ('22222222-2222-4222-8222-222222222224'::uuid, 'district.finance@riverside.test'),
  ('33333333-3333-4333-8333-333333333333'::uuid, 'ad@northfield.test'),
  ('44444444-4444-4444-8444-444444444444'::uuid, 'coach@northfield.test'),
  ('55555555-5555-4555-8555-555555555555'::uuid, 'parent@example.test'),
  ('66666666-6666-4666-8666-666666666666'::uuid, 'ad@southfield.test')
) as seed(id, email)
on conflict do nothing;

insert into public.profiles (id, full_name, email)
select u.id, u.raw_user_meta_data ->> 'full_name', u.email
from auth.users u
where u.id in (
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222',
  '22222222-2222-4222-8222-222222222223',
  '22222222-2222-4222-8222-222222222224',
  '33333333-3333-4333-8333-333333333333',
  '44444444-4444-4444-8444-444444444444',
  '55555555-5555-4555-8555-555555555555',
  '66666666-6666-4666-8666-666666666666'
)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- District and schools
-- ---------------------------------------------------------------------------

insert into public.districts (id, slug, name, status)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'riverside', 'Riverside Unified District', 'active')
on conflict (id) do nothing;

insert into public.schools (id, district_id, slug, name, status)
values
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'northfield', 'Northfield High School', 'active'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'southfield', 'Southfield Preparatory', 'active')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Memberships
-- ---------------------------------------------------------------------------

insert into public.platform_memberships (user_id, role)
values ('11111111-1111-4111-8111-111111111111', 'PLATFORM_OWNER')
on conflict do nothing;

insert into public.district_memberships (district_id, user_id, role)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222222', 'DISTRICT_ADMIN'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222223', 'DISTRICT_OPS'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222224', 'DISTRICT_FINANCE')
on conflict do nothing;

insert into public.school_memberships (id, district_id, school_id, user_id, status)
values
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', '33333333-3333-4333-8333-333333333333', 'active'),
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', '44444444-4444-4444-8444-444444444444', 'active'),
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc3', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', '55555555-5555-4555-8555-555555555555', 'active'),
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc4', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', '66666666-6666-4666-8666-666666666666', 'active')
on conflict do nothing;

insert into public.school_member_roles (district_id, school_id, membership_id, role)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'SCHOOL_AD'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2', 'COACH'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3', 'PARENT'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc4', 'SCHOOL_AD')
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Public settings
-- ---------------------------------------------------------------------------

insert into public.district_public_settings (
  district_id, site_name, primary_color, secondary_color, hero, footer, published
)
values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'Riverside Athletics',
  '#1d4ed8',
  '#0f172a',
  '{"headline":"One district, every school"}'::jsonb,
  'Riverside Unified District',
  true
)
on conflict (district_id) do nothing;

insert into public.school_public_settings (
  school_id, district_id, display_name, primary_color, secondary_color, hero, about, status, published_at
)
values
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'Northfield High Athletics',
    '#166534',
    '#052e16',
    '{"headline":"Home of the Falcons"}'::jsonb,
    'Northfield High School athletics.',
    'published',
    now()
  ),
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'Southfield Prep Athletics',
    '#7c2d12',
    '#1c1917',
    '{"headline":"Southfield Prep"}'::jsonb,
    'Southfield Preparatory athletics.',
    'draft',
    null
  )
on conflict (school_id) do nothing;

-- ---------------------------------------------------------------------------
-- Billing
-- ---------------------------------------------------------------------------

insert into public.plans (id, code, name, price_cents, currency, interval, trial_days, grace_days, features)
values (
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  'district-core',
  'District Core',
  9900,
  'INR',
  'month',
  30,
  14,
  '{"public_site":true,"score_conflicts":true,"standings":true}'::jsonb
)
on conflict (id) do nothing;

insert into public.school_subscriptions (school_id, district_id, plan_id, status, trial_ends_at, provider)
values
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
    'trialing',
    now() + interval '30 days',
    'manual'
  ),
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
    'trialing',
    now() + interval '30 days',
    'manual'
  )
on conflict (school_id) do nothing;

insert into public.entitlements (school_id, district_id, key, value, source)
values
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'public_site', '{"enabled":true}'::jsonb, 'plan'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'public_site', '{"enabled":true}'::jsonb, 'plan')
on conflict (school_id, key) do nothing;
