-- Hotspot is a shared subscription sending pool, not a reservation of Gmail slots per member.
-- Existing connected Gmail identities remain usable after accepting Hotspot.
-- New connections still share the subscription's plan-wide profile cap.

create or replace function public.create_team_hotspot_invite(
  p_owner_user_id uuid,
  p_member_email text,
  p_invite_token text,
  p_max_gmail_profiles integer,
  p_plan_limit integer
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_existing public.team_seats%rowtype;
  v_seat public.team_seats%rowtype;
begin
  if p_owner_user_id is null or p_member_email is null or p_invite_token is null
     or p_plan_limit < 1 or p_plan_limit > 75 then
    raise exception 'Invalid hotspot invitation request';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_owner_user_id::text, 0));

  select * into v_existing
    from public.team_seats
   where owner_user_id = p_owner_user_id
     and lower(member_email) = lower(trim(p_member_email))
   for update;

  if found and v_existing.status <> 'revoked' then
    return jsonb_build_object('ok', false, 'error', 'That email is already added.');
  end if;

  if v_existing.id is not null then
    update public.team_seats
       set member_email = lower(trim(p_member_email)),
           member_user_id = null,
           status = 'pending',
           invite_token = p_invite_token,
           accepted_at = null,
           max_gmail_profiles = p_plan_limit,
           share_snippets = false
     where id = v_existing.id
     returning * into v_seat;
  else
    insert into public.team_seats(
      owner_user_id, member_email, member_user_id, status,
      invite_token, max_gmail_profiles, share_snippets
    ) values (
      p_owner_user_id, lower(trim(p_member_email)), null, 'pending',
      p_invite_token, p_plan_limit, false
    )
    returning * into v_seat;
  end if;

  return jsonb_build_object('ok', true, 'seat', to_jsonb(v_seat));
end;
$$;

create or replace function public.reserve_team_gmail_profile_slot(
  p_reservation_id uuid,
  p_owner_user_id uuid,
  p_user_id uuid,
  p_plan_limit integer,
  p_personal_limit integer
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_total_profiles integer;
  v_total_reservations integer;
  v_personal_profiles integer;
  v_personal_reservations integer;
  v_now timestamptz := clock_timestamp();
begin
  if p_reservation_id is null or p_owner_user_id is null or p_user_id is null
     or p_plan_limit < 1 or p_personal_limit < 1 then
    raise exception 'Invalid Gmail profile reservation request';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_owner_user_id::text, 0));

  delete from public.team_gmail_profile_reservations
   where owner_user_id = p_owner_user_id and expires_at <= v_now;

  if exists (
    select 1 from public.team_gmail_profile_reservations
     where reservation_id = p_reservation_id
       and owner_user_id = p_owner_user_id
       and user_id = p_user_id
  ) then
    return true;
  end if;

  if p_user_id <> p_owner_user_id and not exists (
    select 1 from public.team_seats
     where owner_user_id = p_owner_user_id
       and member_user_id = p_user_id
       and status = 'active'
  ) then
    return false;
  end if;

  select count(*)::integer into v_total_profiles
    from public.gmail_profiles gp
   where gp.connector_id = 'google_mail'
     and (
       gp.user_id = p_owner_user_id
       or gp.user_id in (
         select ts.member_user_id
           from public.team_seats ts
          where ts.owner_user_id = p_owner_user_id
            and ts.status = 'active'
            and ts.member_user_id is not null
       )
     );

  select count(*)::integer into v_total_reservations
    from public.team_gmail_profile_reservations r
   where r.owner_user_id = p_owner_user_id
     and r.expires_at > v_now;

  if v_total_profiles + v_total_reservations >= p_plan_limit then
    return false;
  end if;

  select count(*)::integer into v_personal_profiles
    from public.gmail_profiles gp
   where gp.user_id = p_user_id and gp.connector_id = 'google_mail';

  select count(*)::integer into v_personal_reservations
    from public.team_gmail_profile_reservations r
   where r.owner_user_id = p_owner_user_id
     and r.user_id = p_user_id
     and r.expires_at > v_now;

  if v_personal_profiles + v_personal_reservations >= p_personal_limit then
    return false;
  end if;

  insert into public.team_gmail_profile_reservations(
    reservation_id, owner_user_id, user_id, expires_at
  ) values (
    p_reservation_id, p_owner_user_id, p_user_id, v_now + interval '20 minutes'
  );

  return true;
end;
$$;

revoke all on function public.create_team_hotspot_invite(uuid, text, text, integer, integer)
  from public, anon, authenticated;
revoke all on function public.reserve_team_gmail_profile_slot(uuid, uuid, uuid, integer, integer)
  from public, anon, authenticated;
grant execute on function public.create_team_hotspot_invite(uuid, text, text, integer, integer)
  to service_role;
grant execute on function public.reserve_team_gmail_profile_slot(uuid, uuid, uuid, integer, integer)
  to service_role;

notify pgrst, 'reload schema';
