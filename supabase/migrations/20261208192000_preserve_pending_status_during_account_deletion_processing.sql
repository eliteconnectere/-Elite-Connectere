-- Keep the user's existing pending-deletion UI unchanged while using
-- processing_at as an internal lease for the Storage cleanup worker.
alter table public.account_deletion_requests drop constraint if exists account_deletion_requests_status_check;
alter table public.account_deletion_requests add constraint account_deletion_requests_status_check
  check(status=any(array['pending'::text,'cancelled'::text,'completed'::text]));

create or replace function public.claim_due_account_deletions()
returns table(id uuid,user_id uuid,source text)
language plpgsql security definer set search_path to 'pg_catalog','public','auth'
as $function$
begin
  if auth.role()<>'service_role' then raise exception 'Service role required'; end if;
  return query
  with due as (
    select d.id from public.account_deletion_requests d
    where d.status='pending' and d.scheduled_delete_at<=clock_timestamp()
      and (d.processing_at is null or d.processing_at<=clock_timestamp()-interval '15 minutes')
      and (d.source<>'inactive' or exists(
        select 1 from public.account_lifecycle_outbox o where o.user_id=d.user_id
          and o.event_type='inactive_warning' and o.sent_at is not null))
    order by d.scheduled_delete_at limit 50 for update skip locked
  )
  update public.account_deletion_requests d
  set processing_at=clock_timestamp(),updated_at=clock_timestamp()
  from due where d.id=due.id returning d.id,d.user_id,d.source;
end
$function$;

create or replace function public.release_account_deletion_claim(p_user_id uuid)
returns void language plpgsql security definer set search_path to 'pg_catalog','public','auth'
as $function$
begin
  if auth.role()<>'service_role' then raise exception 'Service role required'; end if;
  update public.account_deletion_requests set processing_at=null,updated_at=clock_timestamp()
  where user_id=p_user_id and status='pending';
end
$function$;

create or replace function public.cancel_account_deletion()
returns void language plpgsql security definer set search_path to 'pg_catalog','public','auth'
as $function$
declare actor uuid:=auth.uid();
begin
  if actor is null then raise exception 'Authentication required'; end if;
  perform 1 from public.account_deletion_requests
  where user_id=actor and status='pending' and processing_at is not null for update;
  if found then raise exception 'Account deletion is already being finalized'; end if;
  update public.account_deletion_requests set status='cancelled',processing_at=null,updated_at=clock_timestamp()
  where user_id=actor and status='pending' and processing_at is null;
  if not found then raise exception 'No pending account deletion'; end if;
end
$function$;

create or replace function public.complete_due_account_deletions(p_user_ids uuid[])
returns integer language plpgsql security definer
set search_path to 'pg_catalog','public','private','auth'
as $function$
declare r record; n integer:=0;
begin
  if auth.role()<>'service_role' then raise exception 'Service role required'; end if;
  if p_user_ids is null or cardinality(p_user_ids)=0 then return 0; end if;
  for r in
    select d.id,d.user_id from public.account_deletion_requests d
    where d.status='pending' and d.processing_at is not null
      and d.scheduled_delete_at<=clock_timestamp() and d.user_id=any(p_user_ids)
      and (d.source<>'inactive' or exists(
        select 1 from public.account_lifecycle_outbox o where o.user_id=d.user_id
          and o.event_type='inactive_warning' and o.sent_at is not null))
    order by d.scheduled_delete_at limit 50 for update skip locked
  loop
    begin
      insert into public.user_data_erasure_requests(user_id,status,requested_at,expires_at,confirmed_at,updated_at)
      values(r.user_id,'countdown',clock_timestamp()-interval '31 minutes',clock_timestamp()-interval '1 minute',null,clock_timestamp())
      on conflict(user_id) do update set status='countdown',requested_at=clock_timestamp()-interval '31 minutes',
        expires_at=clock_timestamp()-interval '1 minute',confirmed_at=null,updated_at=clock_timestamp();
      perform set_config('request.jwt.claim.sub',r.user_id::text,true);
      perform private.confirm_user_data_erasure();
      update public.team_seats set member_user_id=null where member_user_id=r.user_id;
      update public.company_team_seats set member_user_id=null where member_user_id=r.user_id;
      update auth.scim_users set user_id=null where user_id=r.user_id;
      delete from auth.users where id=r.user_id;
      update public.account_deletion_requests set status='completed',processing_at=null,
        completed_at=clock_timestamp(),updated_at=clock_timestamp() where id=r.id;
      n:=n+1;
    exception when others then
      raise warning 'Account deletion failed; claim released for retry: %',sqlerrm;
      update public.account_deletion_requests set processing_at=null,updated_at=clock_timestamp()
      where id=r.id and status='pending';
    end;
  end loop;
  return n;
end
$function$;
