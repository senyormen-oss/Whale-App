-- The admin's listing form now saves the list of cities, which search, city pages and client jobs use.
-- Run AFTER migration_cities.sql. Safe to run more than once.

create or replace function public.admin_upsert_specialist(p jsonb)
returns text
language plpgsql
security definer set search_path = public
as $$
declare
  v_id text := nullif(p ->> 'id', '');
  v_tags text[];
  v_portfolio text[];
  v_cities text[];
  v_level text := coalesce(nullif(p ->> 'level', ''), 'bronze');
  v_status text := case when coalesce((p ->> 'approved')::boolean, true) then 'approved' else 'pending' end;
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;

  if char_length(coalesce(p ->> 'name', '')) not between 2 and 100 then raise exception 'Invalid name'; end if;
  if char_length(coalesce(p ->> 'city', '')) not between 1 and 60 then raise exception 'Invalid city'; end if;
  if coalesce((p ->> 'age')::int, 0) not between 16 and 99 then raise exception 'Invalid age'; end if;
  if coalesce((p ->> 'price')::int, 0) not between 1000 and 100000000 then raise exception 'Invalid price'; end if;
  if coalesce((p ->> 'experience')::int, 0) not between 0 and 60 then raise exception 'Invalid experience'; end if;
  if char_length(coalesce(p ->> 'bio', '')) > 1000 then raise exception 'Bio is too long'; end if;
  if char_length(coalesce(p ->> 'qualification', '')) > 600 then raise exception 'Qualification is too long'; end if;
  if v_level not in ('bronze', 'silver', 'gold', 'platinum') then raise exception 'Invalid level'; end if;

  v_tags := coalesce(array(select jsonb_array_elements_text(coalesce(p -> 'tags', '[]'::jsonb))), '{}');
  v_portfolio := coalesce(array(select jsonb_array_elements_text(coalesce(p -> 'portfolio', '[]'::jsonb))), '{}');
  if coalesce(array_length(v_tags, 1), 0) > 12 then raise exception 'Too many tags'; end if;
  if coalesce(array_length(v_portfolio, 1), 0) > 24 then raise exception 'Too many photos'; end if;

  v_cities := coalesce(array(select jsonb_array_elements_text(coalesce(p -> 'cities', '[]'::jsonb))), '{}');
  if cardinality(v_cities) > 5 then raise exception 'Too many cities'; end if;

  if v_id is null then
    v_id := gen_random_uuid()::text;
    insert into public.specialists (
      id, owner_id, name, category, category_key, city, cities, age, experience, projects, reviews, rating, price,
      verified, level, bio, qualification, avatar, cover, portfolio, tags, available, is_new, moderation_status
    ) values (
      v_id, null, trim(p ->> 'name'), p ->> 'category', p ->> 'category_key', trim(p ->> 'city'), v_cities,
      (p ->> 'age')::int, coalesce((p ->> 'experience')::int, 0), 0, 0, 0, (p ->> 'price')::int,
      coalesce((p ->> 'verified')::boolean, false), v_level, coalesce(p ->> 'bio', ''), coalesce(p ->> 'qualification', ''),
      coalesce(p ->> 'avatar', ''), coalesce(p ->> 'cover', ''), v_portfolio, v_tags,
      coalesce((p ->> 'available')::boolean, true), true, v_status
    );
  else
    update public.specialists set
      name = trim(p ->> 'name'), category = p ->> 'category', category_key = p ->> 'category_key',
      city = trim(p ->> 'city'), cities = case when p ? 'cities' then v_cities else cities end, age = (p ->> 'age')::int, experience = coalesce((p ->> 'experience')::int, 0),
      price = (p ->> 'price')::int, verified = coalesce((p ->> 'verified')::boolean, verified), level = v_level,
      bio = coalesce(p ->> 'bio', ''), qualification = coalesce(p ->> 'qualification', ''),
      avatar = coalesce(p ->> 'avatar', avatar), cover = coalesce(p ->> 'cover', cover),
      portfolio = v_portfolio, tags = v_tags,
      available = coalesce((p ->> 'available')::boolean, available),
      moderation_status = case when p ? 'approved' then v_status else moderation_status end,
      moderation_comment = case when p ? 'approved' and v_status = 'approved' then '' else moderation_comment end
    where id = v_id;
    if not found then raise exception 'Specialist not found'; end if;
  end if;
  return v_id;
end;
$$;
revoke all on function public.admin_upsert_specialist(jsonb) from public, anon;
grant execute on function public.admin_upsert_specialist(jsonb) to authenticated;
