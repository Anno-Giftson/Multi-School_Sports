-- The anonymous public surface: published data only, no private tables at all.
begin;

select plan(23);

insert into auth.users (id, aud, role, email, created_at, updated_at)
values ('99999999-9999-4999-8999-999999999999', 'authenticated', 'authenticated', 'stranger@example.test', now(), now())
on conflict (id) do nothing;

insert into public.profiles (id, full_name, email)
values ('99999999-9999-4999-8999-999999999999', 'Sasha Stranger', 'stranger@example.test')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Anonymous
-- ---------------------------------------------------------------------------
set local role anon;

select is((select count(*)::int from public.districts), 1, 'anon sees the active district');
select is((select count(*)::int from public.schools), 2, 'anon sees the active school directory');
select is((select count(*)::int from public.plans), 1, 'anon sees active plans');
select is((select count(*)::int from public.district_public_settings), 1, 'anon sees published district settings');
select is(
  (select count(*)::int from public.school_public_settings),
  1,
  'anon sees only the published school page'
);
select is(
  (select display_name from public.school_public_settings),
  'Northfield High Athletics',
  'the published school page belongs to Northfield'
);

select throws_ok($$ select * from public.profiles $$, '42501', null, 'anon cannot read profiles');
select throws_ok($$ select * from public.school_memberships $$, '42501', null, 'anon cannot read memberships');
select throws_ok($$ select * from public.school_member_roles $$, '42501', null, 'anon cannot read roles');
select throws_ok($$ select * from public.audit_events $$, '42501', null, 'anon cannot read the audit trail');
select throws_ok($$ select * from public.school_subscriptions $$, '42501', null, 'anon cannot read subscriptions');
select throws_ok($$ select * from public.entitlements $$, '42501', null, 'anon cannot read entitlements');
select throws_ok($$ select * from public.setting_locks $$, '42501', null, 'anon cannot read district locks');
select throws_ok($$ select * from public.platform_settings $$, '42501', null, 'anon cannot read platform settings');
select throws_ok(
  $$ insert into public.schools (district_id, slug, name)
     values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'fake-school', 'Fake School') $$,
  '42501',
  null,
  'anon cannot create schools'
);

reset role;

-- A suspended district disappears from the public surface.
update public.districts set status = 'suspended' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role anon;
select is((select count(*)::int from public.districts), 0, 'suspended districts are hidden from anon');
reset role;
update public.districts set status = 'active' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

-- A suspended school disappears from the public surface even when its page is published.
update public.schools set status = 'suspended' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
set local role anon;
select is((select count(*)::int from public.schools), 1, 'suspended schools are hidden from anon');
select is((select count(*)::int from public.school_public_settings), 0, 'suspended school pages are hidden');
reset role;
update public.schools set status = 'active' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';

-- ---------------------------------------------------------------------------
-- Signed-in user with no memberships
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"99999999-9999-4999-8999-999999999999","role":"authenticated"}', true);

select is((select count(*)::int from public.school_memberships), 0, 'a stranger has no memberships');
select is((select count(*)::int from public.school_public_settings), 1, 'a stranger sees published pages only');
select is((select count(*)::int from public.profiles), 1, 'a stranger sees only their own profile');
select is((select count(*)::int from public.school_subscriptions), 0, 'a stranger sees no billing data');
select is((select count(*)::int from public.district_memberships), 0, 'a stranger sees no district memberships');

reset role;

select * from finish();
rollback;
