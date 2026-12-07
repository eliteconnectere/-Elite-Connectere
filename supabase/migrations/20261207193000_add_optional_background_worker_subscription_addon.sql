alter table public.user_billing
  add column if not exists background_worker_enabled boolean not null default false;

alter table public.payments
  add column if not exists background_worker boolean not null default false;

-- Preserve accounts that had already deliberately enabled Background Worker
-- before it became an optional paid add-on.
update public.user_billing ub
   set background_worker_enabled = true
  from public.workspace_worker_settings ws
 where ws.user_id = ub.user_id
   and ws.enabled is true
   and ub.background_worker_enabled is distinct from true;
