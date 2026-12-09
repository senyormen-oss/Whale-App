-- Several professions per listing: one main category plus up to three extra ones
-- (e.g. Programmer + Web developer + Full-stack + AI engineer). Safe to run more than once.

alter table public.specialists
  add column if not exists extra_categories text[] not null default '{}';

alter table public.specialists drop constraint if exists specialists_extra_categories_max;
alter table public.specialists add constraint specialists_extra_categories_max
  check (cardinality(extra_categories) <= 3);

create index if not exists specialists_extra_categories_idx
  on public.specialists using gin (extra_categories);

-- A category used as an extra profession can't be deleted either, only hidden.
create or replace function public.guard_category_delete()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (
    select 1 from public.specialists
    where category_key = old.key or old.key = any(extra_categories)
  ) then
    raise exception 'Category is in use' using errcode = '23503';
  end if;
  return old;
end $$;

-- New professions.
insert into public.categories (key, slug, name_en, name_ru, name_uz, icon, color, sort) values
  ('fullstack', 'fullstack-razrabotchik', 'Full-stack Developer', 'Full-stack разработчик', 'Full-stack dasturchi', 'code',  '#4D84E6', 95),
  ('ai',        'ai-inzhener',            'AI Engineer',          'AI-инженер',             'AI muhandis',          'idea',  '#844DE6', 96)
on conflict (key) do nothing;
