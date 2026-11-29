-- Personal statistics. Runs with the caller's rights and only ever reads the
-- caller's own rows, so RLS stays the boundary. Aggregated here because watch
-- history can outgrow what the API returns in one response.
create function public.get_my_stats(tz text default 'UTC', for_year integer default null)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  zone text := tz;
  yr integer;
  result jsonb;
begin
  if me is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  if zone is null or not exists (select 1 from pg_catalog.pg_timezone_names n where n.name = zone) then
    zone := 'UTC';
  end if;
  yr := coalesce(for_year, extract(year from now() at time zone zone)::int);

  with lib as (
    select le.id, le.status, le.rating, le.updated_at, mi.id as media_id, mi.title, mi.original_title,
      mi.original_language, mi.kind, mi.category, mi.genres, mi.release_year, mi.poster_url,
      mi.runtime_minutes
    from public.library_entries le
    join public.media_items mi on mi.id = le.media_item_id
    where le.user_id = me
  ),
  ev as (
    select we.event_type, we.season_number, we.is_rewatch, lib.runtime_minutes,
      we.watched_at at time zone zone as local_at
    from public.watch_events we
    join lib on lib.id = we.library_entry_id
    where we.user_id = me
  ),
  -- Taste is what was actually started: planned titles say nothing yet.
  seen as (select * from lib where status <> 'planned')
  select jsonb_build_object(
    'year', yr,
    'titles', (select count(*) from lib),
    'watching', (select count(*) from lib where status = 'watching'),
    'planned', (select count(*) from lib where status = 'planned'),
    -- Anime films and series count as anime only, so the three never overlap.
    'filmsCompleted', (select count(*) from lib where status = 'completed' and kind = 'movie' and category = 'general'),
    'seriesCompleted', (select count(*) from lib where status = 'completed' and kind = 'series' and category = 'general'),
    'animeCompleted', (select count(*) from lib where status = 'completed' and category = 'anime'),
    'uniqueEpisodes', (select count(*) from public.episode_progress p where p.user_id = me and p.season_number > 0),
    'episodeWatches', (select count(*) from ev where event_type = 'episode_watch' and season_number > 0),
    'filmWatches', (select count(*) from ev where event_type = 'movie_watch'),
    'rewatches', (select count(*) from ev where is_rewatch),
    'watches', (select count(*) from ev),
    'timedWatches', (select count(*) from ev where runtime_minutes is not null),
    'minutes', (select coalesce(sum(runtime_minutes), 0) from ev),
    'years', coalesce((
      select jsonb_agg(jsonb_build_object('year', y, 'watches', n) order by y)
      from (select extract(year from local_at)::int as y, count(*) as n from ev group by 1) t
    ), '[]'::jsonb),
    'months', (
      select jsonb_agg(jsonb_build_object('month', m, 'films', f, 'episodes', e) order by m)
      from (
        select g.m,
          count(*) filter (where ev.event_type = 'movie_watch') as f,
          count(*) filter (where ev.event_type = 'episode_watch') as e
        from generate_series(1, 12) as g (m)
        left join ev on extract(year from ev.local_at)::int = yr
          and extract(month from ev.local_at)::int = g.m
        group by g.m
      ) t
    ),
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

revoke all on function public.get_my_stats(text, integer) from public, anon;
grant execute on function public.get_my_stats(text, integer) to authenticated;
