-- NoQueue opens to anyone. Names people choose themselves, limits, account
-- deletion, a place for reports and errors, and a daily call that keeps the
-- database awake.

-- ---------------------------------------------------------------------------
-- Usernames. They were made from email addresses, which let a stranger guess
-- one. New accounts start with a neutral name and nothing from Google; nobody
-- can find them until they've chosen how they appear.
-- ---------------------------------------------------------------------------
alter table public.profiles add column is_set_up boolean not null default false;
comment on column public.profiles.is_set_up is 'The person has chosen their own name. Until then nobody else can find them.';

create function private.neutral_username()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  candidate text;
begin
  loop
    candidate := 'viewer' || substr(md5(gen_random_uuid()::text), 1, 10);
    exit when not exists (select 1 from public.profiles where username = candidate);
  end loop;
  return candidate;
end;
$$;
revoke all on function private.neutral_username() from public, anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username, display_name)
  values (new.id, private.neutral_username(), 'New viewer');
  insert into public.user_preferences (user_id) values (new.id);
  return new;
end;
$$;

-- Existing accounts: a name that still comes from the email address is replaced and
-- chosen again at the next visit. Anyone who picked their own keeps it.
with made as (
  select p.id,
    regexp_replace(left(
      case when char_length(b.base) < 3 then 'viewer' || b.base else b.base end, 18), '[._]+$', '', 'g') as base
  from public.profiles p
  join auth.users u on u.id = p.id
  cross join lateral (
    select regexp_replace(
      regexp_replace(lower(coalesce(split_part(u.email, '@', 1), '')), '[^a-z0-9._]', '', 'g'),
      '^[._]+|[._]+$', '', 'g') as base
  ) b
)
update public.profiles p
set username = case
      when starts_with(p.username, made.base)
        and substr(p.username, char_length(made.base) + 1) ~ '^[0-9]{0,4}$'
      then private.neutral_username() else p.username end,
    is_set_up = not (starts_with(p.username, made.base)
        and substr(p.username, char_length(made.base) + 1) ~ '^[0-9]{0,4}$')
from made
where made.id = p.id;

-- A longer list of names that would read as official. Names already taken stay.
alter table public.profiles drop constraint profiles_username_reserved;
alter table public.profiles add constraint profiles_username_reserved
  check (username not in ('admin', 'administrator', 'moderator', 'mod', 'noqueue', 'support', 'help', 'official', 'staff', 'team', 'security', 'privacy', 'system', 'root', 'anonymous', 'everyone')) not valid;

/* Whether the caller could take this username. Their own counts as free. */
create function public.username_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and lower(trim(candidate)) ~ '^[a-z0-9][a-z0-9._]{1,22}[a-z0-9]$'
    and lower(trim(candidate)) not in ('admin', 'administrator', 'moderator', 'mod', 'noqueue', 'support', 'help', 'official', 'staff', 'team', 'security', 'privacy', 'system', 'root', 'anonymous', 'everyone')
    and not exists (
      select 1 from public.profiles
      where username = lower(trim(candidate)) and id <> auth.uid()
    );
$$;
revoke all on function public.username_available(text) from public, anon;
grant execute on function public.username_available(text) to authenticated;

create or replace function public.find_profiles(search text, max_results integer default 20)
returns table (
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  profile_visibility public.profile_visibility
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username, p.display_name, p.avatar_url, p.profile_visibility
  from public.profiles p
  where auth.uid() is not null
    and p.is_set_up
    and char_length(trim(search)) >= 2
    and starts_with(p.username, lower(trim(search)))
    and not private.is_blocked_between(auth.uid(), p.id)
  order by p.username
  limit least(greatest(max_results, 1), 50);
$$;

-- A profile page stays closed to others until its owner has chosen a name.
do $$
declare
  def text := pg_catalog.pg_get_functiondef('public.get_profile_card(text)'::regprocedure);
begin
  if position('where v.uid is not null' in def) = 0 then
    raise exception 'get_profile_card has changed: update this migration';
  end if;
  execute replace(def, 'where v.uid is not null', 'where v.uid is not null and (t.is_set_up or t.id = v.uid)');
end;
$$;

-- ---------------------------------------------------------------------------
-- Limits, so one person can't use up what everyone shares.
-- ---------------------------------------------------------------------------
create table public.usage_counters (
  user_id uuid not null references auth.users (id) on delete cascade,
  bucket text not null,
  window_start timestamptz not null,
  used integer not null default 1,
  primary key (user_id, bucket, window_start)
);
alter table public.usage_counters enable row level security;
revoke all on public.usage_counters from anon, authenticated;

/* Counts one use. False once the limit for the current window is reached. */
create function private.take_quota(target uuid, bucket_name text, max_uses integer, window_seconds integer)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  start_at timestamptz := to_timestamp(floor(extract(epoch from now()) / window_seconds) * window_seconds);
  total integer;
begin
  insert into public.usage_counters as c (user_id, bucket, window_start)
  values (target, bucket_name, start_at)
  on conflict (user_id, bucket, window_start) do update set used = c.used + 1
  returning used into total;
  if total = 1 then
    delete from public.usage_counters
    where user_id = target and bucket = bucket_name and window_start < start_at;
  end if;
  return total <= max_uses;
end;
$$;
revoke all on function private.take_quota(uuid, text, integer, integer) from public, anon, authenticated;

/* For the Edge Functions: a minute and a day limit in one call. */
create function public.take_catalog_quota(target uuid, bucket_name text, per_minute integer, per_day integer)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  return private.take_quota(target, bucket_name || ':minute', per_minute, 60)
    and private.take_quota(target, bucket_name || ':day', per_day, 86400);
end;
$$;
revoke all on function public.take_catalog_quota(uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.take_catalog_quota(uuid, text, integer, integer) to service_role;

create function public.library_entries_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.library_entries where user_id = new.user_id) >= 10000 then
    raise exception 'a library holds up to 10,000 titles' using errcode = '54000';
  end if;
  return new;
end;
$$;
revoke all on function public.library_entries_limit() from public, anon, authenticated;
create trigger library_entries_limit before insert on public.library_entries
  for each row execute function public.library_entries_limit();

create function public.follows_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.take_quota(new.follower_id, 'follow', 100, 86400) then
    raise exception 'that’s a lot of people for one day. Try again tomorrow' using errcode = '54000';
  end if;
  return new;
end;
$$;
revoke all on function public.follows_limit() from public, anon, authenticated;
create trigger follows_limit before insert on public.follows
  for each row execute function public.follows_limit();

create function private.has_image_room(target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) < 20 from storage.objects
  where bucket_id = 'profile-media' and (storage.foldername(name))[1] = target::text;
$$;
revoke all on function private.has_image_room(uuid) from public, anon;
grant execute on function private.has_image_room(uuid) to authenticated;
drop policy "profile-media: owner uploads" on storage.objects;
create policy "profile-media: owner uploads" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'profile-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and private.has_image_room((select auth.uid()))
  );

-- ---------------------------------------------------------------------------
-- Deleting an account. The Edge Function removes images and the sign-in; every
-- row follows by cascade. Titles typed by hand go too, unless someone else
-- still has them.
-- ---------------------------------------------------------------------------
create function public.purge_manual_titles(target uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  -- Their own uses of those titles first: they'd keep the rows in place.
  delete from public.collection_items ci using public.custom_collections c, public.media_items mi
  where c.id = ci.collection_id and c.user_id = target
    and mi.id = ci.media_item_id and mi.is_manual and mi.created_by = target;
  delete from public.library_entries le using public.media_items mi
  where le.user_id = target and mi.id = le.media_item_id and mi.is_manual and mi.created_by = target;
  delete from public.media_items mi
  where mi.is_manual and mi.created_by = target
    and not exists (select 1 from public.library_entries le where le.media_item_id = mi.id)
    and not exists (select 1 from public.collection_items ci where ci.media_item_id = mi.id);
end;
$$;
revoke all on function public.purge_manual_titles(uuid) from public, anon, authenticated;
grant execute on function public.purge_manual_titles(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Reports and errors, for whoever runs the site.
-- ---------------------------------------------------------------------------
create table private.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table private.admins enable row level security;

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.admins where user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create table public.client_errors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  message text not null check (char_length(message) <= 500),
  page text not null check (char_length(page) <= 120),
  version text not null check (char_length(version) <= 40),
  created_at timestamptz not null default now()
);
alter table public.client_errors enable row level security;
revoke all on public.client_errors from anon, authenticated;

/* Twenty a day each, and kept for a month. */
create function public.report_error(message text, page text, version text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not private.take_quota(auth.uid(), 'error', 20, 86400) then
    return;
  end if;
  delete from public.client_errors where created_at < now() - interval '30 days';
  insert into public.client_errors (user_id, message, page, version)
  values (auth.uid(), left(coalesce(report_error.message, ''), 500), left(coalesce(report_error.page, ''), 120),
    left(coalesce(report_error.version, ''), 40));
end;
$$;
revoke all on function public.report_error(text, text, text) from public, anon;
grant execute on function public.report_error(text, text, text) to authenticated;

create function public.get_admin_inbox()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'reports', coalesce((
      select jsonb_agg(x order by x.created_at desc) from (
        select r.id, r.content_type, r.reason, r.status, r.created_at,
          a.username as reporter, b.username as reported
        from public.user_reports r
        join public.profiles a on a.id = r.reporter_id
        join public.profiles b on b.id = r.reported_user_id
        order by r.created_at desc limit 200) x), '[]'::jsonb),
    'errors', coalesce((
      select jsonb_agg(x order by x.last_seen desc) from (
        select e.message, e.page, e.version, count(*)::int as times, max(e.created_at) as last_seen
        from public.client_errors e
        group by e.message, e.page, e.version
        order by max(e.created_at) desc limit 100) x), '[]'::jsonb),
    'people', (select count(*)::int from public.profiles));
end;
$$;
revoke all on function public.get_admin_inbox() from public, anon;
grant execute on function public.get_admin_inbox() to authenticated;

create function public.set_report_status(report uuid, new_status text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.user_reports set status = new_status::public.report_status where id = report;
end;
$$;
revoke all on function public.set_report_status(uuid, text) from public, anon;
grant execute on function public.set_report_status(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Called once a day, so a free project isn't paused for want of visitors.
-- ---------------------------------------------------------------------------
create function public.awake()
returns boolean
language sql
stable
set search_path = ''
as $$ select true $$;
revoke all on function public.awake() from public;
grant execute on function public.awake() to anon, authenticated;
