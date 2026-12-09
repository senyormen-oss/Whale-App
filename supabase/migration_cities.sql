-- Several cities per listing, from a fixed list (keys such as 'tashkent', 'samarkand', 'online').
-- The old free-text `city` column stays: it holds the main city's name for older code and SEO.
-- Safe to run more than once.

alter table public.specialists
  add column if not exists cities text[] not null default '{}';

alter table public.specialists drop constraint if exists specialists_cities_max;
alter table public.specialists add constraint specialists_cities_max
  check (cardinality(cities) <= 5);

create index if not exists specialists_cities_idx
  on public.specialists using gin (cities);

-- Fill the new column for existing listings from what they typed ("Samarqand", "Самарканд", "Samarkand/Toshkent").
update public.specialists s
set cities = array(
  select distinct k from (
    select case
      when p ~* '^\s*(samar|самар)'            then 'samarkand'
      when p ~* '^\s*(tash|tosh|ташк)'         then 'tashkent'
      when p ~* '^\s*(bukh|buxo|бух)'          then 'bukhara'
      when p ~* '^\s*(andij|андиж)'            then 'andijan'
      when p ~* '^\s*(namang|наманг)'          then 'namangan'
      when p ~* '^\s*(ferg|farg|ферг)'         then 'fergana'
      when p ~* '^\s*(nukus|нукус)'            then 'nukus'
      when p ~* '^\s*(onl|онлайн|удал)'        then 'online'
    end as k
    from unnest(regexp_split_to_array(s.city, '[/,;]+')) as p
  ) t where k is not null
)
where cardinality(s.cities) = 0;
