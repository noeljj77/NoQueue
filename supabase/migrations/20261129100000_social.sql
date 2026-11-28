-- NoQueue Milestone 6: customisable profiles, Top 10, follows, collections,
-- block and report.
--
-- The tables themselves arrived in the core schema; this migration adds the
-- rules around them:
--   * profile layout validated against an allowlist (no arbitrary content)
--   * profile images: a storage bucket where each user writes only their folder
--   * profile card / follow lists / stats / activity as SECURITY DEFINER reads
--     that return only what the viewer is allowed to see
--   * Top 10 and ordering as single atomic calls
--   * going public accepts pending follow requests
--   * small caps on collections, collection items and reports

-- ---------------------------------------------------------------------------
-- Profile images: https anywhere, or http on a loopback host (local Supabase).
-- ---------------------------------------------------------------------------
create function public.is_safe_image_url(url text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select char_length(url) <= 1000
    and (
      url ~ '^https://[^[:space:]]+$'
      or url ~ '^http://(127\.0\.0\.1|localhost)(:[0-9]+)?/[^[:space:]]*$'
    );
$$;

alter table public.profiles drop constraint profiles_avatar_url_check;
alter table public.profiles drop constraint profiles_banner_url_check;
alter table public.profiles
  add constraint profiles_avatar_url_check check (public.is_safe_image_url(avatar_url)),
  add constraint profiles_banner_url_check check (public.is_safe_image_url(banner_url));

-- A few names that would read as official.
alter table public.profiles
  add constraint profiles_username_reserved
  check (username not in ('admin', 'administrator', 'moderator', 'noqueue', 'support', 'staff', 'system'));

-- ---------------------------------------------------------------------------
-- Profile layout: ordered sections, hidden sections, visible stats, poster wall.
-- ---------------------------------------------------------------------------
create function public.jsonb_text_set_ok(value jsonb, allowed text[])
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  items text[];
begin
  if value is null or jsonb_typeof(value) <> 'array' then
    return false;
  end if;
  if exists (select 1 from jsonb_array_elements(value) e where jsonb_typeof(e) <> 'string') then
    return false;
  end if;
  items := array(select jsonb_array_elements_text(value));
  return items <@ allowed
    and cardinality(items) = (select count(distinct i) from unnest(items) i);
end;
$$;

create function public.profile_layout_is_valid(layout jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  sections constant text[] := array[
    'hero', 'top10', 'currently_watching', 'recently_completed',
    'favourite_anime', 'favourite_movies', 'collections', 'activity', 'stats'
  ];
  stat_keys constant text[] := array['titles', 'completed', 'episodes', 'films', 'hours'];
begin
  if layout is null or jsonb_typeof(layout) <> 'object' then
    return false;
  end if;
  if exists (
    select 1 from jsonb_object_keys(layout) k
    where k not in ('sections', 'hidden', 'stats', 'poster_wall')
  ) then
    return false;
  end if;
  if not public.jsonb_text_set_ok(layout -> 'sections', sections) then
    return false;
  end if;
  if layout ? 'hidden' and not public.jsonb_text_set_ok(layout -> 'hidden', sections) then
    return false;
  end if;
  if layout ? 'stats' and not public.jsonb_text_set_ok(layout -> 'stats', stat_keys) then
    return false;
  end if;
  if layout ? 'poster_wall' and jsonb_typeof(layout -> 'poster_wall') <> 'boolean' then
    return false;
  end if;
  return true;
end;
$$;

alter table public.profiles alter column profile_layout set default jsonb_build_object(
  'sections', jsonb_build_array(
    'hero', 'top10', 'currently_watching', 'recently_completed',
    'favourite_anime', 'favourite_movies', 'collections', 'activity', 'stats'
  ),
  'hidden', jsonb_build_array(),
  'stats', jsonb_build_array('titles', 'completed', 'episodes', 'films'),
  'poster_wall', false
);

-- Activity and stats are now governed by show_activity / show_stats alone.
update public.profiles
set profile_layout = jsonb_build_object(
  'sections', profile_layout -> 'sections',
  'hidden', coalesce(
    (select jsonb_agg(h) from jsonb_array_elements_text(profile_layout -> 'hidden') h
     where h not in ('activity', 'stats')),
    '[]'::jsonb
  ),
  'stats', coalesce(profile_layout -> 'stats', jsonb_build_array('titles', 'completed', 'episodes', 'films')),
  'poster_wall', coalesce(profile_layout -> 'poster_wall', 'false'::jsonb)
);

alter table public.profiles
  add constraint profiles_layout_valid check (public.profile_layout_is_valid(profile_layout));

-- ---------------------------------------------------------------------------
-- Going public accepts everyone who asked while the profile was private.
-- ---------------------------------------------------------------------------
create function public.profiles_after_visibility_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.profile_visibility = 'private' and new.profile_visibility = 'public' then
    update public.follows
    set status = 'accepted'
    where followed_id = new.id and status = 'pending';
  end if;
  return null;
end;
$$;

create trigger profiles_after_visibility_change
  after update of profile_visibility on public.profiles
  for each row execute function public.profiles_after_visibility_change();

revoke all on function public.profiles_after_visibility_change() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Profile card: what a viewer may know about a profile, by username.
-- Anyone signed in (and not blocked by the owner) gets the name and avatar so a
-- private profile can still be requested; the rest only when they may view it.
-- A profile whose owner blocked the viewer looks exactly like a missing one.
-- ---------------------------------------------------------------------------
create function public.get_profile_card(target_username text)
returns table (
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  banner_url text,
  bio text,
  profile_visibility public.profile_visibility,
  accent_theme text,
  profile_layout jsonb,
  show_stats boolean,
  show_activity boolean,
  is_self boolean,
  can_view boolean,
  follow_status public.follow_status,
  follows_me boolean,
  i_blocked boolean,
  followers_count integer,
  following_count integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    t.id,
    t.username,
    t.display_name,
    t.avatar_url,
    case when a.can then t.banner_url end,
    case when a.can then t.bio end,
    t.profile_visibility,
    t.accent_theme,
    case when a.can then t.profile_layout end,
    a.can and t.show_stats,
    a.can and t.show_activity,
    t.id = v.uid,
    a.can,
    (select f.status from public.follows f where f.follower_id = v.uid and f.followed_id = t.id),
    exists (
      select 1 from public.follows f
      where f.follower_id = t.id and f.followed_id = v.uid and f.status = 'accepted'
    ),
    exists (select 1 from public.user_blocks b where b.blocker_id = v.uid and b.blocked_id = t.id),
    case when a.can then (
      select count(*)::int from public.follows f where f.followed_id = t.id and f.status = 'accepted'
    ) end,
    case when a.can then (
      select count(*)::int from public.follows f where f.follower_id = t.id and f.status = 'accepted'
    ) end
  from (select auth.uid() as uid) v
  join public.profiles t on t.username = lower(trim(target_username))
  cross join lateral (select public.can_view_profile(v.uid, t.id) as can) a
  where v.uid is not null
    and not exists (
      select 1 from public.user_blocks b where b.blocker_id = t.id and b.blocked_id = v.uid
    );
$$;

-- ---------------------------------------------------------------------------
-- Followers / following of a profile the viewer may see. People either side
-- has blocked are left out.
-- ---------------------------------------------------------------------------
create function public.get_follow_list(target uuid, list text)
returns table (
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  profile_visibility public.profile_visibility,
  since timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username, p.display_name, p.avatar_url, p.profile_visibility,
    coalesce(f.responded_at, f.created_at)
  from public.follows f
  join public.profiles p
    on p.id = case when list = 'followers' then f.follower_id else f.followed_id end
  where list in ('followers', 'following')
    and f.status = 'accepted'
    and (case when list = 'followers' then f.followed_id else f.follower_id end) = target
    and public.can_view_profile(auth.uid(), target)
    and not public.is_blocked_between(auth.uid(), p.id)
  order by coalesce(f.responded_at, f.created_at) desc
  limit 500;
$$;

-- The signed-in user's pending requests, both directions.
create function public.get_my_follow_requests()
returns table (
  direction text,
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  profile_visibility public.profile_visibility,
  requested_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select 'incoming', p.id, p.username, p.display_name, p.avatar_url, p.profile_visibility, f.created_at
  from public.follows f
  join public.profiles p on p.id = f.follower_id
  where f.followed_id = auth.uid() and f.status = 'pending'
  union all
  select 'outgoing', p.id, p.username, p.display_name, p.avatar_url, p.profile_visibility, f.created_at
  from public.follows f
  join public.profiles p on p.id = f.followed_id
  where f.follower_id = auth.uid() and f.status = 'pending'
  order by 7 desc;
$$;

-- People the signed-in user has blocked (the blocks table holds only ids).
create function public.get_my_blocks()
returns table (id uuid, username text, display_name text, avatar_url text, blocked_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username, p.display_name, p.avatar_url, b.created_at
  from public.user_blocks b
  join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = auth.uid()
  order by b.created_at desc;
$$;

-- ---------------------------------------------------------------------------
-- Profile statistics. The owner always sees them; others only when the owner
-- turned stats on, and then only the stats the owner picked. Counts cover the
-- owner's whole library (that is what turning stats on shares).
-- ---------------------------------------------------------------------------
create function public.get_profile_stats(target uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  viewer uuid := auth.uid();
  owner_profile public.profiles;
  result jsonb;
begin
  select * into owner_profile from public.profiles where id = target;
  if not found or viewer is null then
    return null;
  end if;
  if viewer <> target and not (owner_profile.show_stats and public.can_view_profile(viewer, target)) then
    return null;
  end if;

  select jsonb_build_object(
    'titles', (select count(*) from public.library_entries where user_id = target),
    'completed', (select count(*) from public.library_entries where user_id = target and status = 'completed'),
    'episodes', (select count(*) from public.episode_progress where user_id = target and season_number > 0),
    'films', (select count(*) from public.watch_events where user_id = target and event_type = 'movie_watch'),
    'hours', (
      select coalesce(round(sum(mi.runtime_minutes) / 60.0), 0)
      from public.watch_events we
      join public.library_entries le on le.id = we.library_entry_id
      join public.media_items mi on mi.id = le.media_item_id
      where we.user_id = target and mi.runtime_minutes is not null
    )
  ) into result;

  if viewer <> target then
    select coalesce(jsonb_object_agg(s.key, s.value), '{}'::jsonb) into result
    from jsonb_each(result) s
    where s.key in (
      select jsonb_array_elements_text(coalesce(owner_profile.profile_layout -> 'stats', '[]'::jsonb))
    );
  end if;
  return result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Recent watch activity, limited to entries the viewer may see. Watch notes
-- never leave the owner's diary.
-- ---------------------------------------------------------------------------
create function public.get_profile_activity(target uuid, max_results integer default 20)
returns table (
  id uuid,
  event_type public.watch_event_type,
  season_number integer,
  episode_number integer,
  watched_at timestamptz,
  is_rewatch boolean,
  entry_visibility public.visibility,
  media_item_id uuid,
  title text,
  original_title text,
  kind public.media_kind,
  category public.media_category,
  release_year smallint,
  original_language text,
  poster_url text,
  provider text,
  provider_item_id text,
  provider_media_type text
)
language sql
stable
security definer
set search_path = ''
as $$
  select we.id, we.event_type, we.season_number, we.episode_number, we.watched_at, we.is_rewatch,
    le.visibility, mi.id, mi.title, mi.original_title, mi.kind, mi.category, mi.release_year,
    mi.original_language, mi.poster_url, src.provider, src.provider_item_id, src.provider_media_type
  from public.watch_events we
  join public.library_entries le on le.id = we.library_entry_id
  join public.media_items mi on mi.id = le.media_item_id
  left join lateral (
    select s.provider, s.provider_item_id, s.provider_media_type
    from public.media_sources s
    where s.media_item_id = mi.id
    order by s.created_at
    limit 1
  ) src on true
  where we.user_id = target
    and auth.uid() is not null
    and (
      auth.uid() = target
      or (
        exists (select 1 from public.profiles p where p.id = target and p.show_activity)
        and public.can_view_record(auth.uid(), target, le.visibility)
      )
    )
  order by we.watched_at desc, we.id desc
  limit least(greatest(max_results, 1), 50);
$$;

revoke all on function public.get_profile_card(text) from public, anon;
revoke all on function public.get_follow_list(uuid, text) from public, anon;
revoke all on function public.get_my_follow_requests() from public, anon;
revoke all on function public.get_my_blocks() from public, anon;
revoke all on function public.get_profile_stats(uuid) from public, anon;
revoke all on function public.get_profile_activity(uuid, integer) from public, anon;
grant execute on function public.get_profile_card(text) to authenticated;
grant execute on function public.get_follow_list(uuid, text) to authenticated;
grant execute on function public.get_my_follow_requests() to authenticated;
grant execute on function public.get_my_blocks() to authenticated;
grant execute on function public.get_profile_stats(uuid) to authenticated;
grant execute on function public.get_profile_activity(uuid, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Top 10 and ordering: one atomic call each, run with the caller's rights so
-- RLS still decides what they may touch.
-- ---------------------------------------------------------------------------
create function public.set_profile_favorites(entry_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  ids uuid[] := coalesce(entry_ids, '{}');
begin
  if me is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  if cardinality(ids) > 10 then
    raise exception 'Top 10 holds at most ten titles' using errcode = '22023';
  end if;
  if cardinality(ids) <> (select count(distinct i) from unnest(ids) i) then
    raise exception 'a title can appear in your Top 10 only once' using errcode = '22023';
  end if;
  delete from public.profile_favorites where user_id = me;
  -- The composite foreign key rejects entries that aren't the caller's.
  insert into public.profile_favorites (user_id, library_entry_id, position)
  select me, t.entry_id, t.ord::smallint
  from unnest(ids) with ordinality as t (entry_id, ord);
end;
$$;

create function public.reorder_collections(collection_ids uuid[])
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.custom_collections c
  set position = t.ord::int
  from unnest(collection_ids) with ordinality as t (collection_id, ord)
  where c.id = t.collection_id and c.user_id = auth.uid();
$$;

create function public.reorder_collection_items(target_collection uuid, media_ids uuid[])
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.collection_items ci
  set position = t.ord::int
  from unnest(media_ids) with ordinality as t (media_item_id, ord)
  where ci.collection_id = target_collection and ci.media_item_id = t.media_item_id;
$$;

revoke all on function public.set_profile_favorites(uuid[]) from public, anon;
revoke all on function public.reorder_collections(uuid[]) from public, anon;
revoke all on function public.reorder_collection_items(uuid, uuid[]) from public, anon;
grant execute on function public.set_profile_favorites(uuid[]) to authenticated;
grant execute on function public.reorder_collections(uuid[]) to authenticated;
grant execute on function public.reorder_collection_items(uuid, uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- New collections and items go to the end; generous caps stop runaway inserts.
-- ---------------------------------------------------------------------------
create function public.custom_collections_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.custom_collections where user_id = new.user_id) >= 100 then
    raise exception 'you can have up to 100 collections' using errcode = '54000';
  end if;
  new.position := coalesce(
    (select max(position) from public.custom_collections where user_id = new.user_id), 0
  ) + 1;
  return new;
end;
$$;

create trigger custom_collections_before_insert
  before insert on public.custom_collections
  for each row execute function public.custom_collections_before_insert();

create function public.collection_items_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.collection_items where collection_id = new.collection_id) >= 500 then
    raise exception 'a collection holds up to 500 titles' using errcode = '54000';
  end if;
  new.position := coalesce(
    (select max(position) from public.collection_items where collection_id = new.collection_id), 0
  ) + 1;
  new.added_at := now();
  return new;
end;
$$;

create trigger collection_items_before_insert
  before insert on public.collection_items
  for each row execute function public.collection_items_before_insert();

-- Reports: at most 10 a day per reporter; never readable by the reported user.
create function public.user_reports_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (
    select count(*) from public.user_reports
    where reporter_id = new.reporter_id and created_at > now() - interval '1 day'
  ) >= 10 then
    raise exception 'too many reports today' using errcode = '54000';
  end if;
  new.status := 'open';
  new.created_at := now();
  return new;
end;
$$;

create trigger user_reports_before_insert
  before insert on public.user_reports
  for each row execute function public.user_reports_before_insert();

revoke all on function public.custom_collections_before_insert() from public, anon, authenticated;
revoke all on function public.collection_items_before_insert() from public, anon, authenticated;
revoke all on function public.user_reports_before_insert() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Profile images bucket: public URLs (so <img> works), writes only into the
-- uploader's own folder, images only, 3 MB each.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-media', 'profile-media', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "profile-media: owner reads own" on storage.objects
  for select to authenticated
  using (bucket_id = 'profile-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "profile-media: owner uploads" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'profile-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "profile-media: owner replaces" on storage.objects
  for update to authenticated
  using (bucket_id = 'profile-media' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'profile-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "profile-media: owner deletes" on storage.objects
  for delete to authenticated
  using (bucket_id = 'profile-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
