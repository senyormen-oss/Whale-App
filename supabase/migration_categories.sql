-- Categories managed from the admin panel (roadmap H).
-- Everyone can read them; only admins can add, rename, reorder or hide.
-- Safe to run more than once.

create table if not exists public.categories (
  key        text primary key check (key ~ '^[a-z0-9_]{2,32}$'),
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_en    text not null check (length(trim(name_en)) between 2 and 40),
  name_ru    text not null check (length(trim(name_ru)) between 2 and 40),
  name_uz    text not null check (length(trim(name_uz)) between 2 and 40),
  icon       text not null default 'sparkles',
  color      text not null default '#0ABAB5' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  sort       int  not null default 100,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

-- Addresses the site itself uses can never become a category address.
alter table public.categories drop constraint if exists categories_slug_reserved;
alter table public.categories add constraint categories_slug_reserved
  check (slug not in ('search', 'specialist', 'bookings', 'chats', 'profile', 'api', 'admin', 'sitemap', 'robots', 'manifest', 'assets'));

alter table public.categories enable row level security;

drop policy if exists "categories are public" on public.categories;
create policy "categories are public"
  on public.categories for select
  using (true);

drop policy if exists "admins manage categories" on public.categories;
create policy "admins manage categories"
  on public.categories for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;

-- A category that listings still use cannot be deleted, only hidden.
create or replace function public.guard_category_delete()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.specialists where category_key = old.key) then
    raise exception 'Category is in use' using errcode = '23503';
  end if;
  return old;
end $$;

drop trigger if exists categories_guard_delete on public.categories;
create trigger categories_guard_delete
  before delete on public.categories
  for each row execute function public.guard_category_delete();

-- When an admin renames a category, keep the English name stored on listings in step.
create or replace function public.sync_category_name()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.name_en is distinct from old.name_en then
    update public.specialists set category = new.name_en where category_key = new.key;
  end if;
  return new;
end $$;

drop trigger if exists categories_sync_name on public.categories;
create trigger categories_sync_name
  after update on public.categories
  for each row execute function public.sync_category_name();

-- The 13 categories the app started with.
insert into public.categories (key, slug, name_en, name_ru, name_uz, icon, color, sort) values
  ('video',    'videograf',        'Videographer',    'Видеограф',       'Videograf',      'video',      '#E64D4D', 10),
  ('mobile',   'mobilograf',       'Mobilographer',   'Мобилограф',      'Mobilograf',     'smartphone', '#E6844D', 20),
  ('smm',      'smm',              'SMM',             'SMM',             'SMM',            'chart',      '#E6C94D', 30),
  ('target',   'targetolog',       'Targeting',       'Таргетолог',      'Targetolog',     'target',     '#4DE6A0', 40),
  ('content',  'kontent-meyker',   'Content Creator', 'Контент-мейкер',  'Kontent-meyker', 'pen',        '#4DB5E6', 50),
  ('blogger',  'bloger',           'Blogger',         'Блогер',          'Blogger',        'newspaper',  '#844DE6', 60),
  ('photo',    'fotograf',         'Photographer',    'Фотограф',        'Fotograf',       'camera',     '#E64DA8', 70),
  ('prog',     'programmist',      'Programmer',      'Программист',     'Dasturchi',      'code',       '#4D84E6', 80),
  ('web',      'veb-razrabotchik', 'Web Developer',   'Веб-разработчик', 'Veb-dasturchi',  'globe',      '#0ABAB5', 90),
  ('design',   'dizayner',         'Designer',        'Дизайнер',        'Dizayner',       'palette',    '#C94DE6', 100),
  ('model',    'model',            'Model',           'Модель',          'Model',          'shirt',      '#E6A44D', 110),
  ('marketer', 'marketolog',       'Marketer',        'Маркетолог',      'Marketolog',     'megaphone',  '#F0647D', 120),
  ('brand',    'lichnyy-brend',    'Personal Brand',  'Личный бренд',    'Shaxsiy brend',  'crown',      '#7C8CFF', 130)
on conflict (key) do nothing;
