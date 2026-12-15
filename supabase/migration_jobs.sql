-- Jobs: a client describes a task, matching specialists are notified and respond, the client
-- picks one and writes to them in the Whale chat. Run AFTER migration_cities.sql. Idempotent.
--
-- Who sees what
--  * A job is visible to its author, to the Whale team, and (through jobs_for_me) to owners of an
--    approved listing with the same profession and city. It is never public.
--  * The author's phone and surname are not shown to specialists.
--  * A response is visible to the job's author, the specialist who wrote it, and the team.

-- 1) Tables -------------------------------------------------------------------------------------
create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category_key text not null references public.categories (key) on update cascade,
  city text not null check (city ~ '^[a-z]{2,30}$'),
  description text not null check (char_length(description) between 10 and 1000),
  budget int check (budget between 1000 and 1000000000),
  needed_on date,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days'
);
create index if not exists jobs_user_idx on public.jobs (user_id, created_at desc);
create index if not exists jobs_open_idx on public.jobs (category_key, created_at desc) where status = 'open';

create table if not exists public.job_responses (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  specialist_id text not null references public.specialists (id) on delete cascade,
  message text not null check (char_length(message) between 5 and 1000),
  price int check (price between 1000 and 1000000000),
  created_at timestamptz not null default now(),
  unique (job_id, specialist_id)
);
create index if not exists job_responses_specialist_idx on public.job_responses (specialist_id);

-- Everything is written through the functions below; the tables themselves are read-only.
alter table public.jobs enable row level security;
alter table public.job_responses enable row level security;
revoke all on public.jobs, public.job_responses from anon, authenticated;
grant select on public.jobs, public.job_responses to authenticated;

drop policy if exists "authors and the team read jobs" on public.jobs;
create policy "authors and the team read jobs" on public.jobs
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists "authors, responders and the team read responses" on public.job_responses;
create policy "authors, responders and the team read responses" on public.job_responses
  for select to authenticated using (
    exists (select 1 from public.jobs j where j.id = job_id and j.user_id = auth.uid())
    or exists (select 1 from public.specialists s where s.id = specialist_id and s.owner_id = auth.uid())
    or public.is_admin()
  );

-- "/jobs" is now a page of the site, so a category can't take that address.
alter table public.categories drop constraint if exists categories_slug_reserved;
alter table public.categories add constraint categories_slug_reserved
  check (slug not in ('search', 'specialist', 'bookings', 'chats', 'profile', 'jobs', 'api', 'admin', 'sitemap', 'robots', 'manifest', 'assets'));

-- 2) Matching -----------------------------------------------------------------------------------
-- Same profession (main or extra) and same city. An "online" job suits everyone in the profession,
-- and a listing that works online gets jobs from any city.
create or replace function public.job_matches(j public.jobs, s public.specialists)
returns boolean language sql stable set search_path = public as $$
  select s.approved and s.published and s.owner_id is not null and s.owner_id <> j.user_id
    and (s.category_key = j.category_key or j.category_key = any (s.extra_categories))
    and (j.city = 'online' or j.city = any (s.cities) or 'online' = any (s.cities))
$$;
revoke all on function public.job_matches(public.jobs, public.specialists) from public, anon, authenticated;

-- 3) Notifications ------------------------------------------------------------------------------
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('new_request', 'request_confirmed', 'request_cancelled', 'request_completed',
                  'client_cancelled', 'listing_approved', 'listing_rejected', 'listing_needs_changes',
                  'new_job', 'job_response'));

create or replace function public.job_notification_data(j public.jobs)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'job_id', j.id, 'category_key', j.category_key,
    'category', (select name_ru from public.categories where key = j.category_key),
    'city', j.city, 'budget', j.budget, 'date', j.needed_on, 'text', left(j.description, 300))
$$;
revoke all on function public.job_notification_data(public.jobs) from public, anon, authenticated;

-- 4) The client posts a job ---------------------------------------------------------------------
-- Returns the new id and how many specialists were told about it.
create or replace function public.create_job(
  p_category text, p_city text, p_description text, p_budget int default null, p_needed_on date default null
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_job public.jobs;
  v_count int;
begin
  if auth.uid() is null then raise exception 'You must be signed in' using errcode = '28000'; end if;
  if public.is_user_blocked(auth.uid()) then raise exception 'Account blocked' using errcode = '42501'; end if;
  if not exists (select 1 from public.categories where key = p_category and active) then raise exception 'Invalid category'; end if;
  if p_needed_on is not null and (p_needed_on < current_date - 1 or p_needed_on > current_date + 365) then raise exception 'Choose a valid date'; end if;

  -- One at a time per person, so the limits below can't be raced.
  perform pg_advisory_xact_lock(hashtext('create_job' || auth.uid()::text));
  if (select count(*) from public.jobs where user_id = auth.uid() and status = 'open' and expires_at > now()) >= 5
     or (select count(*) from public.jobs where user_id = auth.uid() and created_at > now() - interval '1 day') >= 5 then
    raise exception 'Too many jobs';
  end if;

  insert into public.jobs (user_id, category_key, city, description, budget, needed_on)
  values (auth.uid(), p_category, p_city, btrim(p_description), p_budget, p_needed_on)
  returning * into v_job;

  insert into public.notifications (user_id, kind, data)
  select distinct s.owner_id, 'new_job', public.job_notification_data(v_job)
  from public.specialists s
  where public.job_matches(v_job, s) and not public.is_user_blocked(s.owner_id);
  get diagnostics v_count = row_count;

  perform public.send_to_telegram(jsonb_build_object('team', true, 'kind', 'new_job', 'data', public.job_notification_data(v_job)));
  return jsonb_build_object('id', v_job.id, 'notified', v_count);
end $$;
revoke all on function public.create_job(text, text, text, int, date) from public, anon;
grant execute on function public.create_job(text, text, text, int, date) to authenticated;

-- The author (or the team) closes a job: it leaves every feed and takes no more responses.
create or replace function public.close_job(p_job uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.jobs set status = 'closed' where id = p_job and (user_id = auth.uid() or public.is_admin());
  if not found then raise exception 'Job not found'; end if;
end $$;
revoke all on function public.close_job(uuid) from public, anon;
grant execute on function public.close_job(uuid) to authenticated;

-- 5) The specialist's feed ----------------------------------------------------------------------
create or replace function public.jobs_for_me()
returns table (
  id uuid, category_key text, city text, description text, budget int, needed_on date, created_at timestamptz,
  client_name text, responses int, listing_ids text[], my_message text, my_price int
)
language sql stable security definer set search_path = public as $$
  select j.id, j.category_key, j.city, j.description, j.budget, j.needed_on, j.created_at,
    coalesce((select split_part(btrim(p.full_name), ' ', 1) from public.profiles p where p.id = j.user_id), ''),
    (select count(*)::int from public.job_responses r where r.job_id = j.id),
    m.ids, mine.message, mine.price
  from public.jobs j
  cross join lateral (
    select array_agg(s.id order by (s.category_key = j.category_key) desc, s.rating desc) as ids
    from public.specialists s where s.owner_id = auth.uid() and public.job_matches(j, s)
  ) m
  left join lateral (
    select r.message, r.price from public.job_responses r
    join public.specialists s on s.id = r.specialist_id and s.owner_id = auth.uid()
    where r.job_id = j.id order by r.created_at limit 1
  ) mine on true
  where j.status = 'open' and j.expires_at > now() and m.ids is not null
    and not public.is_user_blocked(j.user_id) and not public.is_user_blocked(auth.uid())
  order by j.created_at desc
  limit 100
$$;
revoke all on function public.jobs_for_me() from public, anon;
grant execute on function public.jobs_for_me() to authenticated;

create or replace function public.respond_to_job(p_job uuid, p_specialist_id text, p_message text, p_price int default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_job public.jobs;
  v_spec public.specialists;
begin
  if auth.uid() is null then raise exception 'You must be signed in' using errcode = '28000'; end if;
  if public.is_user_blocked(auth.uid()) then raise exception 'Account blocked' using errcode = '42501'; end if;

  -- Locking the job makes the checks below safe when several people respond at once.
  select * into v_job from public.jobs where id = p_job for update;
  if not found or v_job.status <> 'open' or v_job.expires_at <= now() then raise exception 'Job is closed'; end if;
  select * into v_spec from public.specialists where id = p_specialist_id and owner_id = auth.uid();
  if not found or not public.job_matches(v_job, v_spec) then raise exception 'Job is closed'; end if;
  -- One response per person, even with several listings.
  if exists (select 1 from public.job_responses r join public.specialists s on s.id = r.specialist_id
             where r.job_id = p_job and s.owner_id = auth.uid()) then
    raise exception 'Already responded' using errcode = '23505';
  end if;
  if (select count(*) from public.job_responses where job_id = p_job) >= 30 then raise exception 'Too many responses'; end if;

  insert into public.job_responses (job_id, specialist_id, message, price)
  values (p_job, p_specialist_id, btrim(p_message), p_price);

  insert into public.notifications (user_id, kind, specialist_id, data)
  values (v_job.user_id, 'job_response', p_specialist_id,
          public.job_notification_data(v_job) || jsonb_build_object('specialist_name', v_spec.name, 'price', p_price, 'text', left(btrim(p_message), 300)));
end $$;
revoke all on function public.respond_to_job(uuid, text, text, int) from public, anon;
grant execute on function public.respond_to_job(uuid, text, text, int) to authenticated;

notify pgrst, 'reload schema';
