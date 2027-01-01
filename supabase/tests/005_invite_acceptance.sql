-- Invite acceptance: the invited user activates their own membership, and nobody else's.
begin;

select plan(12);

insert into auth.users (id, aud, role, email, created_at, updated_at)
values
  ('77777777-7777-4777-8777-777777777777', 'authenticated', 'authenticated', 'invited.coach@northfield.test', now(), now()),
  ('88888888-8888-4888-8888-888888888888', 'authenticated', 'authenticated', 'invited.parent@example.test', now(), now())
on conflict (id) do nothing;

-- Two pending school invitations plus one pending district invitation for the coach.
insert into public.school_memberships (id, district_id, school_id, user_id, status)
values
  (
    'a1000000-0000-4000-8000-000000000001',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
    '77777777-7777-4777-8777-777777777777',
    'invited'
  ),
  (
    'a1000000-0000-4000-8000-000000000002',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
    '88888888-8888-4888-8888-888888888888',
    'invited'
  );

insert into public.district_memberships (id, district_id, user_id, role, status)
values (
  'a2000000-0000-4000-8000-000000000001',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '77777777-7777-4777-8777-777777777777',
  'DISTRICT_OPS',
  'invited'
);

select is(
  (select status from public.school_memberships where id = 'a1000000-0000-4000-8000-000000000001'),
  'invited',
  'the invitation starts as invited'
);

-- ---------------------------------------------------------------------------
-- Anonymous visitors cannot accept anything
-- ---------------------------------------------------------------------------
set local role anon;

select throws_ok(
  $$ select public.accept_pending_memberships() $$,
  '42501',
  null,
  'anon cannot accept invitations'
);

reset role;

-- ---------------------------------------------------------------------------
-- The invited user accepts
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"77777777-7777-4777-8777-777777777777","role":"authenticated"}', true);

select is(public.accept_pending_memberships(), 2, 'accepting activates the school and district invitations');
select is(
  (select status from public.school_memberships where id = 'a1000000-0000-4000-8000-000000000001'),
  'active',
  'the invited membership becomes active'
);
select is(
  (select status from public.district_memberships where id = 'a2000000-0000-4000-8000-000000000001'),
  'active',
  'the district membership becomes active'
);
select is(public.accept_pending_memberships(), 0, 'accepting twice is a no-op');
select is(
  (select status from public.school_memberships where id = 'a1000000-0000-4000-8000-000000000002'),
  'invited',
  'another user''s invitation is untouched'
);
select is(public.is_school_member('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1'), true, 'the accepted member is now a member');
select is(public.is_school_member('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2'), false, 'the accepted member gains nothing at another school');
reset role;

-- Audit rows are only visible to district admins, so count them as the database owner.
select is(
  (select count(*) from public.audit_events where action = 'membership.accepted' and actor_user_id = '77777777-7777-4777-8777-777777777777'),
  1::bigint,
  'acceptance writes exactly one audit event'
);
select is(
  (select count(*) from public.audit_events where action = 'membership.accepted' and actor_user_id = '88888888-8888-4888-8888-888888888888'),
  0::bigint,
  'the audit event is attributed to the accepting user only'
);

select ok(
  not has_function_privilege('anon', 'public.accept_pending_memberships()', 'execute'),
  'anon has no execute privilege on accept_pending_memberships'
);

select * from finish();
rollback;
