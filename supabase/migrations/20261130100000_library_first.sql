-- The diary is gone: NoQueue shows what and how much you've completed, never
-- when. The activity feed goes with it, and statistics stop asking for dates.
-- A completed film counts as watched once without needing a logged viewing.
-- Stored viewings are kept: they still carry episode progress and rewatches.

drop function public.get_profile_activity(uuid, integer);

drop function public.get_my_stats(text, integer);

-- The caller's own numbers, with the caller's rights: RLS stays the boundary.
create function public.get_my_stats()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  result jsonb;
begin
  if me is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;

  with ev as (
    select we.library_entry_id, count(*) as n
    from public.watch_events we
    where we.user_id = me
    group by 1
  ),
  lib as (
    select le.status, le.rating, le.updated_at, mi.id as media_id, mi.title, mi.original_title,
      mi.original_language, mi.kind, mi.category, mi.genres, mi.release_year, mi.poster_url,
      mi.runtime_minutes,
      greatest(
        coalesce(ev.n, 0),
        case when mi.kind = 'movie' and le.status = 'completed' then 1 else 0 end
      ) as viewings
    from public.library_entries le
    join public.media_items mi on mi.id = le.media_item_id
    left join ev on ev.library_entry_id = le.id
    where le.user_id = me
  ),
  -- Taste is what was actually started: planned titles say nothing yet.
  seen as (select * from lib where status <> 'planned')
  select jsonb_build_object(
    'titles', (select count(*) from lib),
    'watching', (select count(*) from lib where status = 'watching'),
    'planned', (select count(*) from lib where status = 'planned'),
    -- Anime films and series count as anime only, so the three never overlap.
    'filmsCompleted', (select count(*) from lib where status = 'completed' and kind = 'movie' and category = 'general'),
    'seriesCompleted', (select count(*) from lib where status = 'completed' and kind = 'series' and category = 'general'),
    'animeCompleted', (select count(*) from lib where status = 'completed' and category = 'anime'),
    'uniqueEpisodes', (select count(*) from public.episode_progress p where p.user_id = me and p.season_number > 0),
    'watches', (select coalesce(sum(viewings), 0) from lib),
    'timedWatches', (select coalesce(sum(viewings), 0) from lib where runtime_minutes is not null),
    'minutes', (select coalesce(sum(viewings * runtime_minutes), 0) from lib),
    'genres', coalesce((
      select jsonb_agg(jsonb_build_object('name', t.name, 'count', t.n) order by t.n desc, t.name)
      from (
        select u.name, count(*) as n from seen cross join lateral unnest(seen.genres) as u (name)
        group by u.name order by n desc, u.name limit 8
      ) t
    ), '[]'::jsonb),
    'languages', coalesce((
      select jsonb_agg(jsonb_build_object('code', t.code, 'count', t.n) order by t.n desc, t.code)
      from (
        select original_language as code, count(*) as n from seen
        where original_language is not null group by 1
      ) t
    ), '[]'::jsonb),
    'topRated', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.media_id, 'title', t.title, 'original_title', t.original_title,
        'original_language', t.original_language, 'kind', t.kind, 'category', t.category,
        'release_year', t.release_year, 'poster_url', t.poster_url, 'rating', t.rating,
        'media_sources', coalesce((
          select jsonb_agg(jsonb_build_object(
            'provider', s.provider, 'provider_item_id', s.provider_item_id,
            'provider_media_type', s.provider_media_type) order by s.created_at)
          from public.media_sources s where s.media_item_id = t.media_id
        ), '[]'::jsonb)
      ) order by t.rating desc, t.updated_at desc)
      from (select * from lib where rating is not null order by rating desc, updated_at desc limit 6) t
    ), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;

revoke all on function public.get_my_stats() from public, anon;
grant execute on function public.get_my_stats() to authenticated;

-- What others see, when the owner shares statistics and only the ones picked.
create or replace function public.get_profile_stats(target uuid)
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
  if viewer <> target and not (owner_profile.show_stats and private.can_view_profile(viewer, target)) then
    return null;
  end if;

  select jsonb_build_object(
    'titles', (select count(*) from public.library_entries where user_id = target),
    'completed', (select count(*) from public.library_entries where user_id = target and status = 'completed'),
    'episodes', (select count(*) from public.episode_progress where user_id = target and season_number > 0),
    'films', (
      select count(*)
      from public.library_entries le
      join public.media_items mi on mi.id = le.media_item_id
      where le.user_id = target and le.status = 'completed' and mi.kind = 'movie'
    ),
    'hours', (
      select coalesce(round(sum(mi.runtime_minutes * greatest(
        (select count(*) from public.watch_events we where we.library_entry_id = le.id),
        case when mi.kind = 'movie' and le.status = 'completed' then 1 else 0 end
      )) / 60.0), 0)
      from public.library_entries le
      join public.media_items mi on mi.id = le.media_item_id
      where le.user_id = target and mi.runtime_minutes is not null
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

-- Friends saw each title's finish and change dates in the API's answer, though
-- no screen showed them. They now get the titles in order, and no dates.
drop function public.get_shared_entries(uuid);

create function public.get_shared_entries(target uuid)
returns table (
  rank bigint,
  id uuid,
  media_item_id uuid,
  status public.library_status,
  is_favorite boolean,
  visibility public.visibility,
  current_season_number integer,
  current_episode_number integer,
  kind public.media_kind,
  category public.media_category,
  title text,
  original_title text,
  original_language text,
  release_year smallint,
  poster_url text,
  backdrop_url text,
  known_episode_count integer,
  media_sources jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select row_number() over (order by coalesce(le.completed_at, le.updated_at::date) desc, le.updated_at desc, le.id),
    le.id, le.media_item_id, le.status, le.is_favorite, le.visibility,
    le.current_season_number, le.current_episode_number,
    mi.kind, mi.category, mi.title, mi.original_title, mi.original_language, mi.release_year,
    mi.poster_url, mi.backdrop_url, mi.known_episode_count,
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'provider', s.provider, 'provider_item_id', s.provider_item_id,
        'provider_media_type', s.provider_media_type) order by s.created_at)
      from public.media_sources s where s.media_item_id = mi.id
    ), '[]'::jsonb)
  from public.library_entries le
  join public.media_items mi on mi.id = le.media_item_id
  where le.user_id = target
    and private.can_view_record((select auth.uid()), le.user_id, le.visibility);
$$;

revoke all on function public.get_shared_entries(uuid) from public, anon;
grant execute on function public.get_shared_entries(uuid) to authenticated;
