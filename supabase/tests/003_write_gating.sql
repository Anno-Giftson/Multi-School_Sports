-- Write gating: read-only schools, district setting locks, and the append-only audit trail.
begin;

select plan(24);

-- ---------------------------------------------------------------------------
-- Read-only enforcement
-- ---------------------------------------------------------------------------
update public.school_subscriptions
   set status = 'read_only'
 where school_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);

select is(public.school_is_writable('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1'), false, 'read-only school is not writable');

with changed as (
  update public.school_public_settings set about = 'blocked edit' returning 1
)
select is((select count(*)::int from changed), 0, 'read-only school cannot edit its public page');

select throws_ok(
  $$ insert into public.school_memberships (district_id, school_id, user_id, status)
     values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
             'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
             '99999999-9999-4999-8999-999999999999',
             'active') $$,
  '42501',
  null,
  'read-only school cannot add staff'
);

reset role;

update public.school_subscriptions
   set status = 'grace'
 where school_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);

select is(public.school_is_writable('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1'), true, 'grace period stays writable');

with changed as (
  update public.school_public_settings set about = 'grace edit' returning 1
)
select is((select count(*)::int from changed), 1, 'grace period allows writes');

reset role;

update public.school_subscriptions
   set status = 'past_due'
 where school_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
select is(public.school_is_writable('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1'), true, 'past_due stays writable');
reset role;

update public.school_subscriptions
   set status = 'canceled'
 where school_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
select is(public.school_is_writable('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1'), false, 'canceled is not writable');
reset role;

update public.school_subscriptions
   set status = 'active'
 where school_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';

update public.schools set status = 'suspended' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
select is(public.school_is_writable('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1'), false, 'suspended school is not writable');
reset role;

update public.schools set status = 'active' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';

-- A school with no subscription row fails closed.
insert into public.schools (id, district_id, slug, name, status)
values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'pending-prep', 'Pending Prep', 'active');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select is(public.school_is_writable('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3'), false, 'missing subscription fails closed');
reset role;

-- ---------------------------------------------------------------------------
-- District setting locks
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);

select lives_ok(
  $$ insert into public.setting_locks (district_id, key, locked)
     values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'primary_color', true) $$,
  'district admin can lock a public field'
);

with changed as (
  update public.school_public_settings
     set primary_color = '#000000'
   where school_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1'
  returning 1
)
select is((select count(*)::int from changed), 1, 'district admin can override a locked field');

reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);

select throws_ok(
  $$ update public.school_public_settings
        set primary_color = '#123456'
      where school_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1' $$,
  '42501',
  null,
  'school cannot override a locked public field'
);

with changed as (
  update public.school_public_settings
     set about = 'not locked, still editable'
   where school_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1'
  returning 1
)
select is((select count(*)::int from changed), 1, 'unlocked fields stay editable by the school');

select is(
  (select count(*)::int from public.setting_locks),
  1,
  'school staff can read the district locks that apply to them'
);

reset role;

-- ---------------------------------------------------------------------------
-- Audit trail
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);

select lives_ok(
  $$ select public.log_audit_event(
       p_action => 'school.public_settings.updated',
       p_entity_type => 'school_public_settings',
       p_entity_id => 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
       p_district_id => 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
       p_school_id => 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
       p_reason => 'branding refresh'
     ) $$,
  'school admin can write an audit event for their own school'
);

select is((select count(*)::int from public.audit_events), 1, 'school admin sees their own audit event');

select throws_ok(
  $$ select public.log_audit_event(
       p_action => 'school.public_settings.updated',
       p_entity_type => 'school_public_settings',
       p_district_id => 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
       p_school_id => 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2'
     ) $$,
  '42501',
  null,
  'school admin cannot write an audit event for another school'
);

select throws_ok(
  $$ insert into public.audit_events (action, entity_type) values ('forged', 'schools') $$,
  '42501',
  null,
  'audit events cannot be inserted directly'
);

select throws_ok(
  $$ update public.audit_events set action = 'rewritten' $$,
  '42501',
  null,
  'audit events cannot be updated'
);

select throws_ok(
  $$ delete from public.audit_events $$,
  '42501',
  null,
  'audit events cannot be deleted'
);

reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);

select lives_ok(
  $$ select public.log_audit_event(
       p_action => 'school.suspended',
       p_entity_type => 'schools',
       p_entity_id => 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
       p_district_id => 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
       p_school_id => 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
       p_reason => 'non-payment'
     ) $$,
  'district admin can write an audit event for a school in their district'
);

select is((select count(*)::int from public.audit_events), 2, 'district admin sees district audit events');
select is(
  (select actor_role from public.audit_events where action = 'school.suspended'),
  'DISTRICT_ADMIN',
  'audit actor role is derived from the session'
);

reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);

select is(
  (select count(*)::int from public.audit_events),
  1,
  'school admin cannot see the district-level audit event'
);

reset role;

select * from finish();
rollback;
