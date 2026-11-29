-- Closes gaps between what the app shows and what the API answers.
--   1. Ratings, notes and dates of shared entries were readable by anyone who
--      could see the entry. Entries are now owner-only; others read the shared
--      columns through get_shared_entries.
--   2. The privacy helpers took any viewer and owner and were callable through
--      the API, so anyone could ask "does X privately track this?" or "did X
--      block me?". They move to a schema the API doesn't expose.
--   3. media_items.created_by listed every title a person was first to add.
--   4. Hand-added titles were readable by everyone signed in.
--   5. find_profiles accepted LIKE wildcards, listing every user.

-- ---------------------------------------------------------------------------
-- Helpers leave the API. Policies and triggers refer to them by identity, so
-- they keep working; function bodies refer by name and are rewritten below.
-- ---------------------------------------------------------------------------
create schema private;
revoke all on schema private from public, anon;
-- Policies run as the caller, who therefore needs to reach the helpers.
grant usage on schema private to authenticated;

alter function public.is_blocked_between(uuid, uuid) set schema private;
alter function public.is_accepted_follower(uuid, uuid) set schema private;
alter function public.can_view_profile(uuid, uuid) set schema private;
alter function public.can_view_record(uuid, uuid, public.visibility) set schema private;
alter function public.is_title_hidden_from(uuid, uuid, uuid) set schema private;

do $$
declare
  fn record;
  def text;
begin
  for fn in
    select p.oid from pg_catalog.pg_proc p
    where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
      and p.prokind = 'f'
      and p.prosrc ~ 'public\.(is_blocked_between|is_accepted_follower|can_view_profile|can_view_record|is_title_hidden_from)\('
  loop
    def := pg_catalog.pg_get_functiondef(fn.oid);
    def := regexp_replace(
      def,
      'public\.(is_blocked_between|is_accepted_follower|can_view_profile|can_view_record|is_title_hidden_from)\(',
      'private.\1(', 'g'
    );
    execute def;
  end loop;
end;
$$;

-- Nothing else needs to be callable either.
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.follows_before_update() from public, anon, authenticated;
revoke all on function public.is_safe_image_url(text) from public, anon;
revoke all on function public.jsonb_text_set_ok(jsonb, text[]) from public, anon;
revoke all on function public.profile_layout_is_valid(jsonb) from public, anon;
-- Check constraints run as the writer.
grant execute on function public.is_safe_image_url(text) to authenticated, service_role;
grant execute on function public.jsonb_text_set_ok(jsonb, text[]) to authenticated, service_role;
grant execute on function public.profile_layout_is_valid(jsonb) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Library entries: the row (rating, notes, dates) belongs to its owner alone.
-- ---------------------------------------------------------------------------
create function private.can_view_entry(viewer uuid, entry_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.library_entries le
    where le.id = entry_id and private.can_view_record(viewer, le.user_id, le.visibility)
  );
$$;

revoke all on function private.can_view_entry(uuid, uuid) from public, anon;
grant execute on function private.can_view_entry(uuid, uuid) to authenticated;

drop policy "library: read permitted" on public.library_entries;
create policy "library: owner reads" on public.library_entries
  for select to authenticated using (user_id = (select auth.uid()));

-- This policy looked through library_entries, which others can no longer read.
drop policy "favorites: read permitted" on public.profile_favorites;
create policy "favorites: read permitted" on public.profile_favorites
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or private.can_view_entry((select auth.uid()), library_entry_id)
  );

-- What a profile shows of someone's entries: no rating, no notes, no start date.
create function public.get_shared_entries(target uuid)
returns table (
  id uuid,
  media_item_id uuid,
  status public.library_status,
  is_favorite boolean,
  visibility public.visibility,
  completed_at date,
  updated_at timestamptz,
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
  select le.id, le.media_item_id, le.status, le.is_favorite, le.visibility, le.completed_at,
    le.updated_at, le.current_season_number, le.current_episode_number,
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

-- ---------------------------------------------------------------------------
-- Titles: who added one is nobody's business, and a hand-added title is only
-- visible to people who could meet it: its creator, anyone tracking it, and
-- anyone it has been shared with through an entry or a collection.
-- ---------------------------------------------------------------------------
create function private.can_view_manual_title(viewer uuid, title_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select viewer is not null and (
    exists (select 1 from public.media_items mi where mi.id = title_id and mi.created_by = viewer)
    or exists (
      select 1 from public.library_entries le
      where le.media_item_id = title_id
        and private.can_view_record(viewer, le.user_id, le.visibility)
    )
    or exists (
      select 1
      from public.collection_items ci
      join public.custom_collections c on c.id = ci.collection_id
      where ci.media_item_id = title_id
        and private.can_view_record(viewer, c.user_id, c.visibility)
        and not private.is_title_hidden_from(viewer, c.user_id, title_id)
    )
  );
$$;

revoke all on function private.can_view_manual_title(uuid, uuid) from public, anon;
grant execute on function private.can_view_manual_title(uuid, uuid) to authenticated;

drop policy "media_items: signed-in read" on public.media_items;
create policy "media_items: read permitted" on public.media_items
  for select to authenticated
  using (not is_manual or private.can_view_manual_title((select auth.uid()), id));

-- Everything except created_by, metadata and the row timestamps.
revoke select on public.media_items from authenticated;
grant select (
  id, kind, category, title, original_title, overview, release_date, release_year,
  original_language, origin_countries, genres, poster_url, backdrop_url, runtime_minutes,
  known_season_count, known_episode_count, is_manual
) on public.media_items to authenticated;

-- ---------------------------------------------------------------------------
-- Search matches a literal prefix.
-- ---------------------------------------------------------------------------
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
    and char_length(trim(search)) >= 2
    and starts_with(p.username, lower(trim(search)))
    and not private.is_blocked_between(auth.uid(), p.id)
  order by p.username
  limit least(greatest(max_results, 1), 50);
$$;
