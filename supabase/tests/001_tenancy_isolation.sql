-- Tenancy isolation: a school user must never reach another school's data.
begin;

select plan(28);

-- Fixed fixtures from supabase/seed.sql
-- district   aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa
-- school A   bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1 (Northfield)
-- school B   bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2 (Southfield)
-- AD A       33333333-3333-4333-8333-333333333333
-- coach A    44444444-4444-4444-8444-444444444444
-- parent A   55555555-5555-4555-8555-555555555555
-- AD B       66666666-6666-4666-8666-666666666666
-- district   22222222-2222-4222-8222-222222222222 (admin)
-- platform   11111111-1111-4111-8111-111111111111 (owner)

-- ---------------------------------------------------------------------------
-- School AD (School A)
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);

select is(
  (select count(*)::int from public.schools),
  2,
  'active schools are part of the public directory'
);

select is(
  (select count(*)::int from public.schools where status <> 'active'),
  0,
  'AD cannot discover non-active schools'
);

select is(
  (select count(*)::int from public.school_public_settings),
  1,
  'AD sees only their own public settings'
);

select is(
  (select count(*)::int from public.school_memberships),
  3,
  'AD sees the three memberships of their own school'
);

select is(
  (select count(*)::int from public.school_memberships
    where school_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2'),
  0,
  'AD cannot see School B memberships'
);

select is(
  (select count(*)::int from public.school_member_roles
    where school_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2'),
  0,
  'AD cannot see School B roles'
);

with changed as (
  update public.school_public_settings
     set about = 'tampered'
   where school_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2'
  returning 1
)
select is((select count(*)::int from changed), 0, 'AD cannot update School B public settings');

with changed as (
  update public.schools set name = 'Renamed' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2' returning 1
)
select is((select count(*)::int from changed), 0, 'AD cannot rename School B');

with changed as (
  update public.school_public_settings set about = 'Northfield about' returning 1
)
select is((select count(*)::int from changed), 1, 'AD can update their own public settings');

select throws_ok(
  $$ insert into public.school_memberships (district_id, school_id, user_id, status)
     values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
             'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
             '55555555-5555-4555-8555-555555555555',
             'active') $$,
  '42501',
  null,
  'AD cannot add a membership to School B'
);

select is(
  (select count(*)::int from public.profiles where id = '66666666-6666-4666-8666-666666666666'),
  0,
  'AD cannot read a profile that only belongs to School B'
);

select is(
  (select count(*)::int from public.profiles where id = '44444444-4444-4444-8444-444444444444'),
  1,
  'AD can read a profile of a member of their own school'
);

select is(
  (select count(*)::int from public.audit_events),
  0,
  'AD sees no audit events before any are written'
);

reset role;

-- ---------------------------------------------------------------------------
-- Coach (School A)
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}', true);

select is(
  (select count(*)::int from public.schools),
  2,
  'coach sees the public school directory'
);

select is(
  (select count(*)::int from public.school_memberships),
  1,
  'coach sees only their own membership'
);

with changed as (
  update public.school_public_settings set about = 'coach edit' returning 1
)
select is((select count(*)::int from changed), 0, 'coach cannot edit school public settings');

select throws_ok(
  $$ insert into public.school_member_roles (district_id, school_id, membership_id, role)
     values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
             'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
             'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
             'SCHOOL_AD') $$,
  '42501',
  null,
  'coach cannot grant themselves the SCHOOL_AD role'
);

reset role;

-- ---------------------------------------------------------------------------
-- Parent (School A)
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated"}', true);

select is(
  (select count(*)::int from public.school_memberships),
  1,
  'parent sees only their own membership'
);

select is(
  (select count(*)::int from public.profiles),
  1,
  'parent sees only their own profile'
);

select is(
  (select count(*)::int from public.districts),
  1,
  'parent can read the active district public row'
);

reset role;

-- ---------------------------------------------------------------------------
-- District admin
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);

select is(
  (select count(*)::int from public.schools),
  2,
  'district admin sees every school in the district'
);

select is(
  (select count(*)::int from public.profiles where id = '11111111-1111-4111-8111-111111111111'),
  0,
  'district admin cannot read the platform owner profile'
);

select throws_ok(
  $$ insert into public.platform_memberships (user_id, role)
     values ('22222222-2222-4222-8222-222222222222', 'PLATFORM_OWNER') $$,
  '42501',
  null,
  'district admin cannot grant themselves a platform role'
);

select throws_ok(
  $$ insert into public.district_memberships (district_id, user_id, role)
     values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
             '55555555-5555-4555-8555-555555555555',
             'DISTRICT_ADMIN') $$,
  '42501',
  null,
  'district admin cannot create another district admin'
);

select lives_ok(
  $$ insert into public.district_memberships (district_id, user_id, role)
     values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
             '55555555-5555-4555-8555-555555555555',
             'DISTRICT_OPS') $$,
  'district admin can add operations staff'
);

reset role;

-- ---------------------------------------------------------------------------
-- Platform owner
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

select is(
  (select count(*)::int from public.schools),
  2,
  'platform owner sees every school'
);

select is(
  (select count(*)::int from public.profiles),
  8,
  'platform owner sees every profile'
);

select is(
  (select count(*)::int from public.platform_settings),
  1,
  'platform owner can read platform settings'
);

reset role;

select * from finish();
rollback;
