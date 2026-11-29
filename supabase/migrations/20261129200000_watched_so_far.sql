-- "How far have you watched?" when a series is added or edited. Episodes marked
-- that way were watched at some unknown time, so they count towards progress
-- and totals but never appear in the diary, activity or monthly charts.
alter table public.watch_events
  add column undated boolean not null default false,
  add constraint watch_events_undated_episodes_only check (not undated or event_type = 'episode_watch');

-- At most one undated mark per episode.
create unique index watch_events_one_undated_idx
  on public.watch_events (library_entry_id, season_number, episode_number) where undated;

-- An undated mark predates everything logged: whatever date a later viewing
-- carries, that viewing is the rewatch.
create or replace function public.refresh_watch_group(
  p_entry uuid,
  p_user uuid,
  p_type public.watch_event_type,
  p_season integer,
  p_episode integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_first timestamptz;
  v_last timestamptz;
begin
  -- The earliest watch is the first viewing; every later one is a rewatch.
  update public.watch_events we
  set is_rewatch = ranked.rn > 1
  from (
    select id, row_number() over (order by undated desc, watched_at, created_at, id) as rn
    from public.watch_events
    where library_entry_id = p_entry
      and event_type = p_type
      and season_number is not distinct from p_season
      and episode_number is not distinct from p_episode
  ) ranked
  where we.id = ranked.id
    and we.is_rewatch is distinct from (ranked.rn > 1);

  if p_type <> 'episode_watch' then
    return;
  end if;

  select count(*), min(watched_at), max(watched_at)
  into v_count, v_first, v_last
  from public.watch_events
  where library_entry_id = p_entry
    and event_type = 'episode_watch'
    and season_number = p_season
    and episode_number = p_episode;

  if v_count = 0 then
    delete from public.episode_progress
    where library_entry_id = p_entry
      and season_number = p_season
      and episode_number = p_episode;
  else
    insert into public.episode_progress as ep (
      user_id, library_entry_id, season_number, episode_number,
      first_watched_at, last_watched_at, times_watched
    )
    values (p_user, p_entry, p_season, p_episode, v_first, v_last, v_count)
    on conflict (library_entry_id, season_number, episode_number) do update
      set first_watched_at = excluded.first_watched_at,
          last_watched_at = excluded.last_watched_at,
          times_watched = excluded.times_watched;
  end if;
end;
$$;

-- Makes the watched episodes match the answer: marks the listed ones that
-- aren't watched yet, and takes back earlier marks beyond them. Viewings the
-- user logged themselves, and specials, are never touched. Caller's rights.
create function public.set_watched_so_far(target_entry uuid, seasons integer[], episodes integer[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  last_season integer;
  last_episode integer;
begin
  if me is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  if seasons is null or episodes is null or cardinality(seasons) <> cardinality(episodes) then
    raise exception 'each episode needs a season' using errcode = '22023';
  end if;
  if cardinality(seasons) > 5000 then
    raise exception 'too many episodes at once' using errcode = '54000';
  end if;

  delete from public.watch_events we
  where we.library_entry_id = target_entry
    and we.user_id = me
    and we.undated
    and we.season_number > 0
    and not exists (
      select 1 from unnest(seasons, episodes) as t (s, e)
      where t.s = we.season_number and t.e = we.episode_number
    );

  insert into public.watch_events
    (user_id, library_entry_id, event_type, season_number, episode_number, undated)
  select distinct me, target_entry, 'episode_watch'::public.watch_event_type, t.s, t.e, true
  from unnest(seasons, episodes) as t (s, e)
  where not exists (
    select 1 from public.episode_progress p
    where p.library_entry_id = target_entry and p.season_number = t.s and p.episode_number = t.e
  );

  select t.s, t.e into last_season, last_episode
  from unnest(seasons, episodes) as t (s, e)
  where t.s > 0
  order by t.s desc, t.e desc
  limit 1;

  update public.library_entries
  set current_season_number = last_season, current_episode_number = last_episode
  where id = target_entry and user_id = me;
  if not found then
    raise exception 'entry not found' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.set_watched_so_far(uuid, integer[], integer[]) from public, anon;
grant execute on function public.set_watched_so_far(uuid, integer[], integer[]) to authenticated;

-- Activity and the charts by month and year leave undated marks out. Each edit
-- is checked, so this fails loudly if a function no longer reads as expected.
do $$
declare
  def text;
  edited text;
begin
  def := pg_get_functiondef('public.get_profile_activity(uuid, integer)'::regprocedure);
  edited := replace(def, 'where we.user_id = target', 'where we.user_id = target and not we.undated');
  if edited = def then raise exception 'get_profile_activity not updated'; end if;
  execute edited;

  def := pg_get_functiondef('public.get_my_stats(text, integer)'::regprocedure);
  edited := replace(def, 'select we.event_type, we.season_number,', 'select we.undated, we.event_type, we.season_number,');
  if edited = def then raise exception 'get_my_stats columns not updated'; end if;
  def := edited;
  edited := replace(def, 'count(*) as n from ev group by 1', 'count(*) as n from ev where not undated group by 1');
  if edited = def then raise exception 'get_my_stats years not updated'; end if;
  def := edited;
  edited := replace(def, 'left join ev on extract', 'left join ev on not ev.undated and extract');
  if edited = def then raise exception 'get_my_stats months not updated'; end if;
  execute edited;
end;
$$;
