-- Whether a listing is one person or an agency/studio. Safe to run more than once.
alter table public.specialists
  add column if not exists account_type text not null default 'person';

alter table public.specialists drop constraint if exists specialists_account_type_check;
alter table public.specialists add constraint specialists_account_type_check
  check (account_type in ('person', 'agency'));

-- When each listing was created, so "New in Whale" can show the newest first.
alter table public.specialists
  add column if not exists created_at timestamptz not null default now();
