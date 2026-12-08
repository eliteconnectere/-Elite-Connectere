-- Fix the permanent Erase Data confirmation: Storage objects must be removed
-- through the Storage API. The browser already removes this user's chat images
-- before calling confirm_user_data_erasure(); the SQL function must not bypass
-- Storage's protection trigger.
create or replace function private.confirm_user_data_erasure()
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'auth'
as $function$
declare
  actor uuid := auth.uid();
  request_row public.user_data_erasure_requests;
  confirmed_at_value timestamptz;
  target record;
begin
  if actor is null then raise exception 'Authentication required'; end if;
  select * into request_row from public.user_data_erasure_requests where user_id=actor for update;
  if not found then raise exception 'No active erasure request exists'; end if;
  if request_row.status='completed' then
    return jsonb_build_object('status','completed','confirmed_at',request_row.confirmed_at);
  end if;
  if request_row.status<>'countdown' then raise exception 'No active erasure request exists'; end if;
  if request_row.expires_at>clock_timestamp() then raise exception 'The 30-minute waiting period has not ended'; end if;

  confirmed_at_value:=clock_timestamp();
  for target in
    select * from (values
      ('rex_execution_jobs','user_id'),('rex_action_approvals','user_id'),
      ('rex_conversation_messages','user_id'),('rex_conversations','user_id'),
      ('rex_dynamic_feature_data','user_id'),('rex_events','user_id'),
      ('rex_memory_entries','user_id'),('rex_memory_settings','user_id'),
      ('rex_personal_destinations','user_id'),('rex_service_registrations','owner_user_id'),
      ('rex_service_identities','owner_user_id'),('rex_settings','user_id'),
      ('campaign_delivery_history','user_id'),('campaigns','user_id'),
      ('rex_dynamic_features','user_id'),('gmail_connect_attempts','user_id'),
      ('gmail_profiles','user_id'),('app_user_connections','user_id'),('user_presence','user_id')
    ) as items(table_name,column_name)
  loop
    if to_regclass(format('public.%I',target.table_name)) is not null then
      execute format('delete from public.%I where %I=$1',target.table_name,target.column_name) using actor;
    end if;
  end loop;

  if to_regclass('public.chat_message_hidden') is not null
     and to_regclass('public.chat_messages') is not null
     and to_regclass('public.connections') is not null then
    insert into public.chat_message_hidden(user_id,message_id)
    select actor,m.id from public.chat_messages m
    join public.connections c on c.id=m.connection_id
    where c.user_a=actor or c.user_b=actor
    on conflict(user_id,message_id) do nothing;
  end if;

  -- Storage API cleanup happens before this RPC; never delete storage.objects directly.
  if to_regclass('public.chat_messages') is not null then
    delete from public.chat_messages where sender_id=actor;
  end if;
  if to_regclass('public.chat_profiles') is not null then
    delete from public.chat_profiles where user_id=actor;
  end if;
  if to_regclass('public.connection_requests') is not null then
    delete from public.connection_requests where sender_id=actor or receiver_id=actor;
  end if;

  update public.user_data_erasure_requests
  set status='completed',confirmed_at=confirmed_at_value,updated_at=confirmed_at_value
  where user_id=actor;
  return jsonb_build_object('status','completed','confirmed_at',confirmed_at_value,
    'preserved',jsonb_build_array('auth account','payments and billing','subscription entitlements',
      'send_events and protected sending statistics','gmail identity usage limits and account penalties',
      'team seats and account-protection records','erasure audit record','other participants shared-message records'));
end
$function$;

alter table public.account_deletion_requests add column if not exists processing_at timestamptz;
alter table public.account_deletion_requests drop constraint if exists account_deletion_requests_status_check;
alter table public.account_deletion_requests add constraint account_deletion_requests_status_check
  check(status=any(array['pending'::text,'processing'::text,'cancelled'::text,'completed'::text]));

create or replace function public.claim_due_account_deletions()
returns table(id uuid,user_id uuid,source text)
language plpgsql security definer set search_path to 'pg_catalog','public','auth'
as $function$
begin
  if auth.role()<>'service_role' then raise exception 'Service role required'; end if;
  return query
  with due as (
    select d.id from public.account_deletion_requests d
    where d.scheduled_delete_at<=clock_timestamp()
      and (d.status='pending' or (d.status='processing' and d.processing_at<=clock_timestamp()-interval '15 minutes'))
      and (d.source<>'inactive' or exists(
        select 1 from public.account_lifecycle_outbox o where o.user_id=d.user_id
          and o.event_type='inactive_warning' and o.sent_at is not null))
    order by d.scheduled_delete_at limit 50 for update skip locked
  )
  update public.account_deletion_requests d
  set status='processing',processing_at=clock_timestamp(),updated_at=clock_timestamp()
  from due where d.id=due.id returning d.id,d.user_id,d.source;
end
$function$;

create or replace function public.release_account_deletion_claim(p_user_id uuid)
returns void language plpgsql security definer set search_path to 'pg_catalog','public','auth'
as $function$
begin
  if auth.role()<>'service_role' then raise exception 'Service role required'; end if;
  update public.account_deletion_requests set status='pending',processing_at=null,updated_at=clock_timestamp()
  where user_id=p_user_id and status='processing';
end
$function$;

drop function if exists public.complete_due_account_deletions();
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
    where d.status='processing' and d.scheduled_delete_at<=clock_timestamp()
      and d.user_id=any(p_user_ids)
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
      update public.account_deletion_requests set status='pending',processing_at=null,updated_at=clock_timestamp()
      where id=r.id and status='processing';
    end;
  end loop;
  return n;
end
$function$;

revoke all on function public.claim_due_account_deletions() from public,anon,authenticated;
revoke all on function public.release_account_deletion_claim(uuid) from public,anon,authenticated;
revoke all on function public.complete_due_account_deletions(uuid[]) from public,anon,authenticated;
grant execute on function public.claim_due_account_deletions() to service_role;
grant execute on function public.release_account_deletion_claim(uuid) to service_role;
grant execute on function public.complete_due_account_deletions(uuid[]) to service_role;

create extension if not exists pg_net with schema extensions;
do $schedule$
declare old_job record;
begin
  for old_job in select jobid from cron.job where jobname='complete-due-account-deletions'
  loop perform cron.unschedule(old_job.jobid); end loop;
end
$schedule$;
select cron.schedule('complete-due-account-deletions','*/15 * * * *',$job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='elite_connectere_project_url')
      || '/functions/v1/process-due-account-deletions',
    headers := jsonb_build_object('Content-Type','application/json',
      'apikey',(select decrypted_secret from vault.decrypted_secrets where name='elite_connectere_anon_key'),
      'Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='elite_connectere_anon_key')),
    body := '{}'::jsonb);
$job$);
