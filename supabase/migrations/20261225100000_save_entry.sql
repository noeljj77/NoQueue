-- Saves an entry and "how far have you watched?" together or not at all, so a
-- failure or a closed page can't leave a title Completed with nothing watched.
-- Runs as the caller, so the library's own rules still apply. `changes` holds
-- only the columns to write; leave out the episodes to leave them alone.
create function public.save_entry(
  changes jsonb,
  target_entry uuid default null,
  target_media uuid default null,
  seasons integer[] default null,
  episodes integer[] default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  entry uuid;
begin
  if me is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;

  if target_entry is not null then
    select e.id into entry from public.library_entries e
    where e.id = target_entry and e.user_id = me;
  else
    -- Already added, perhaps in another tab: that entry is the one to change.
    insert into public.library_entries (user_id, media_item_id)
    values (me, target_media)
    on conflict (user_id, media_item_id) do nothing;
    select e.id into entry from public.library_entries e
    where e.media_item_id = target_media and e.user_id = me;
  end if;
  if entry is null then
    raise exception 'entry not found' using errcode = '42501';
  end if;

  if changes <> '{}'::jsonb then
    update public.library_entries e set
      status = case when changes ? 'status'
        then (changes ->> 'status')::public.library_status else e.status end,
      completed_at = case when changes ? 'completed_at'
        then (changes ->> 'completed_at')::date else e.completed_at end,
      rating = case when changes ? 'rating'
        then (changes ->> 'rating')::smallint else e.rating end,
      review = case when changes ? 'review'
        then changes ->> 'review' else e.review end,
      review_has_spoilers = case when changes ? 'review_has_spoilers'
        then (changes ->> 'review_has_spoilers')::boolean else e.review_has_spoilers end,
      is_favorite = case when changes ? 'is_favorite'
        then (changes ->> 'is_favorite')::boolean else e.is_favorite end,
      visibility = case when changes ? 'visibility'
        then (changes ->> 'visibility')::public.visibility else e.visibility end
    where e.id = entry;
  end if;

  if seasons is not null or episodes is not null then
    perform public.set_watched_so_far(entry, seasons, episodes);
  end if;
  return entry;
end;
$$;

revoke all on function public.save_entry(jsonb, uuid, uuid, integer[], integer[]) from public, anon;
grant execute on function public.save_entry(jsonb, uuid, uuid, integer[], integer[]) to authenticated;
