-- Milestone 5: watch tracking.
--
-- watch_events is the record of every viewing. episode_progress and the
-- is_rewatch flags are derived from it by triggers, in the same transaction,
-- so a rewatch can never inflate the unique-episode count and an edited or
-- deleted watch always leaves consistent totals. Clients write watch_events
-- only; episode_progress is read-only to them.

-- Episode watches always name a season (specials are season 0; single-season anime use 1).
alter table public.watch_events
  add constraint watch_events_episode_has_season
  check (event_type <> 'episode_watch' or season_number is not null);

create index watch_events_group_idx
  on public.watch_events (library_entry_id, event_type, season_number, episode_number);

-- Episode watches belong to series, film watches to films; no future dates.
create function public.watch_events_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_kind public.media_kind;
begin
  select mi.kind into v_kind
  from public.library_entries le
  join public.media_items mi on mi.id = le.media_item_id
  where le.id = new.library_entry_id;

  if v_kind is null then
    raise exception 'Library entry not found' using errcode = '23503';
  end if;
  if (new.event_type = 'episode_watch') <> (v_kind = 'series') then
    raise exception 'A % can''t have % events', v_kind, new.event_type using errcode = '23514';
  end if;
  -- A day of slack covers time zones ahead of the server.
  if new.watched_at > now() + interval '1 day' then
    raise exception 'Watch dates can''t be in the future' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger watch_events_before_write
  before insert or update on public.watch_events
  for each row execute function public.watch_events_before_write();

-- Recomputes one "group" (a film's watches, or one episode's watches) from
-- watch_events: rewatch flags by date order, and the episode's progress row.
create function public.refresh_watch_group(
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
    select id, row_number() over (order by watched_at, created_at, id) as rn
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

create function public.watch_events_after_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Skip nested firings: the rewatch-flag update inside refresh_watch_group,
  -- and cascades from deleting a library entry (its progress goes with it).
  if pg_trigger_depth() > 1 then
    return null;
  end if;
  if tg_op in ('UPDATE', 'DELETE') then
    perform public.refresh_watch_group(
      old.library_entry_id, old.user_id, old.event_type, old.season_number, old.episode_number
    );
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    perform public.refresh_watch_group(
      new.library_entry_id, new.user_id, new.event_type, new.season_number, new.episode_number
    );
  end if;
  return null;
end;
$$;

create trigger watch_events_after_write
  after insert or update or delete on public.watch_events
  for each row execute function public.watch_events_after_write();

revoke all on function public.watch_events_before_write() from public, anon, authenticated;
revoke all on function public.watch_events_after_write() from public, anon, authenticated;
revoke all on function public.refresh_watch_group(uuid, uuid, public.watch_event_type, integer, integer)
  from public, anon, authenticated;

-- episode_progress is derived: owners read it, only the trigger writes it.
drop policy "episode_progress: owner all" on public.episode_progress;
create policy "episode_progress: owner reads" on public.episode_progress
  for select to authenticated
  using (user_id = (select auth.uid()));
revoke insert, update, delete on public.episode_progress from authenticated;
