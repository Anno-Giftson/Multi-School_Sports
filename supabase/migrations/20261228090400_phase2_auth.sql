-- Phase 2: invite acceptance.
--
-- Invitations create memberships in the `invited` state. The invited user is the only one who can
-- activate their own row, and RLS deliberately gives them no update policy, so activation happens
-- through this security-definer function instead.

create or replace function public.accept_pending_memberships()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_school_count integer := 0;
  v_district_count integer := 0;
begin
  if v_user is null then
    raise exception 'accepting an invite requires an authenticated session' using errcode = 'insufficient_privilege';
  end if;

  update public.school_memberships
     set status = 'active',
         updated_at = now()
   where user_id = v_user
     and status = 'invited';
  get diagnostics v_school_count = row_count;

  update public.district_memberships
     set status = 'active',
         updated_at = now()
   where user_id = v_user
     and status = 'invited';
  get diagnostics v_district_count = row_count;

  if v_school_count + v_district_count > 0 then
    perform public.log_audit_event(
      'membership.accepted',
      'membership',
      null,
      null,
      null,
      null,
      jsonb_build_object(
        'school_memberships', v_school_count,
        'district_memberships', v_district_count
      ),
      'invite accepted by the invited user'
    );
  end if;

  return v_school_count + v_district_count;
end;
$$;

revoke all on function public.accept_pending_memberships() from public, anon;
grant execute on function public.accept_pending_memberships() to authenticated;
