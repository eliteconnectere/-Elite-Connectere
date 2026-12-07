alter table public.payments
  add column if not exists payment_type text not null default 'subscription';

alter table public.payments
  drop constraint if exists payments_payment_type_check;

alter table public.payments
  add constraint payments_payment_type_check
  check (payment_type in ('subscription', 'worker_addon'));
