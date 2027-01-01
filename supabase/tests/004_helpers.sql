-- Helper functions: correct answers, and not callable by anonymous visitors.
begin;

select plan(26);

insert into auth.users (id, aud, role, email, created_at, updated_at)
values ('99999999-9999-4999-8999-999999999999', 'authenticated', 'authenticated', 'stranger@example.test', now(), now())
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Anonymous cannot execute authorization helpers
-- ---------------------------------------------------------------------------
set local role anon;

select throws_ok(
  $$ select public.is_school_admin('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1') $$,
  '42501', null, 'anon cannot execute is_school_admin'
);
select throws_ok(
  $$ select public.is_platform_owner() $$,
  '42501', null, 'anon cannot execute is_platform_owner'
);
select throws_ok(
  $$ select public.school_is_writable('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1') $$,
  '42501', null, 'anon cannot execute school_is_writable'
);
select throws_ok(
  $$ select public.can_view_profile('33333333-3333-4333-8333-333333333333') $$,
  '42501', null, 'anon cannot execute can_view_profile'
);

reset role;

-- ---------------------------------------------------------------------------
-- Signed-in user with no memberships
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"99999999-9999-4999-8999-999999999999","role":"authenticated"}', true);

select is(public.current_user_id(), '99999999-9999-4999-8999-999999999999'::uuid, 'current_user_id comes from the session');
select is(public.is_platform_owner(), false, 'stranger is not a platform owner');
select is(public.is_platform_staff(), false, 'stranger is not platform staff');
select is(public.is_school_member('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1'), false, 'stranger is not a school member');
select is(public.is_school_admin('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1'), false, 'stranger is not a school admin');
select is(public.is_district_member('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), false, 'stranger is not a district member');
select is(
  public.can_view_profile('33333333-3333-4333-8333-333333333333'),
  false,
  'stranger cannot view an unrelated profile'
);
select is(
  public.school_is_writable('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1'),
  true,
  'writability describes the school, not the caller'
);

reset role;

-- ---------------------------------------------------------------------------
-- School AD (School A)
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);

select is(public.is_school_admin('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1'), true, 'AD administers their own school');
select is(public.is_school_admin('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2'), false, 'AD does not administer another school');
select is(
  public.has_school_role('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', array['SCHOOL_AD', 'COACH']),
  true,
  'role helper matches any requested role'
);
select is(
  public.has_school_role('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', array['NURSE']),
  false,
  'role helper does not invent roles'
);
select is(
  public.owns_membership('cccccccc-cccc-4ccc-8ccc-ccccccccccc1'),
  true,
  'AD owns their own membership'
);
select is(
  public.owns_membership('cccccccc-cccc-4ccc-8ccc-ccccccccccc2'),
  false,
  'AD does not own a colleague membership'
);
select is(
  public.can_view_profile('44444444-4444-4444-8444-444444444444'),
  true,
  'AD can view profiles of their own staff'
);
select is(
  public.can_view_profile('66666666-6666-4666-8666-666666666666'),
  false,
  'AD cannot view the profile of another school admin'
);
select is(public.is_district_member('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), false, 'school AD has no district powers');

reset role;

-- ---------------------------------------------------------------------------
-- District ops and finance
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222223","role":"authenticated"}', true);
select is(public.is_district_member('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), true, 'ops is a district member');
select is(public.is_district_admin('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), false, 'ops is not a district admin');
reset role;

-- ---------------------------------------------------------------------------
-- Platform support is staff but not owner
-- ---------------------------------------------------------------------------
insert into public.platform_memberships (user_id, role)
values ('99999999-9999-4999-8999-999999999999', 'PLATFORM_SUPPORT');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"99999999-9999-4999-8999-999999999999","role":"authenticated"}', true);
select is(public.is_platform_support(), true, 'support membership grants support access');
select is(public.is_platform_owner(), false, 'support is not owner');
select is(public.is_platform_staff(), true, 'support counts as platform staff');
reset role;

select * from finish();
rollback;
