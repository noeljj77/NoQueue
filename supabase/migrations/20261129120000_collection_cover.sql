-- A chosen cover lived on custom_collections, whose read policy knows nothing
-- about titles, so a shared collection revealed a privately tracked title used
-- as its cover. The choice moves onto collection_items, where the existing
-- policy already hides private titles.
alter table public.collection_items add column is_cover boolean not null default false;

update public.collection_items ci
set is_cover = true
from public.custom_collections c
where c.id = ci.collection_id and c.cover_media_item_id = ci.media_item_id;

create unique index collection_items_one_cover_idx
  on public.collection_items (collection_id) where is_cover;

alter table public.custom_collections drop column cover_media_item_id;

-- Sets the cover (null for the collage). Caller's rights: RLS limits it to owners.
create function public.set_collection_cover(target_collection uuid, media_id uuid default null)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Clear first: the one-cover index is checked row by row.
  update public.collection_items set is_cover = false
  where collection_id = target_collection and is_cover;
  if media_id is not null then
    update public.collection_items set is_cover = true
    where collection_id = target_collection and media_item_id = media_id;
  end if;
end;
$$;

revoke all on function public.set_collection_cover(uuid, uuid) from public, anon;
grant execute on function public.set_collection_cover(uuid, uuid) to authenticated;
