-- NoQueue security: privacy helpers, signup trigger, social triggers, RLS.
--
-- Access model ("public" = any signed-in user; anonymous visitors read nothing):
--   * Owners always read and write their own rows.
--   * Another signed-in user can read a library entry or collection only when
--     neither has blocked the other AND
--       - visibility = 'public'    and the owner's profile is public or the viewer is an accepted follower, or
--       - visibility = 'followers' and the viewer is an accepted follower.
--   * A public profile never makes a private entry readable.
--   * Watch events and episode progress are owner-only.
--   * Catalogue writes and catalog_cache are service-role only.
--
-- SECURITY DEFINER helpers read follows/blocks/profiles without recursing into
-- RLS. Each pins search_path to '' and is executable by `authenticated` only.

-- ---------------------------------------------------------------------------
-- Privacy helpers
-- ---------------------------------------------------------------------------
create function public.is_blocked_between(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;

create function public.is_accepted_follower(viewer uuid, owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.follows
    where follower_id = viewer and followed_id = owner and status = 'accepted'
  );
$$;

create function public.can_view_profile(viewer uuid, owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    viewer is not null
    and (
      viewer = owner
      or (
        not public.is_blocked_between(viewer, owner)
        and (
          exists (select 1 from public.profiles p where p.id = owner and p.profile_visibility = 'public')
          or public.is_accepted_follower(viewer, owner)
        )
      )
    );
$$;

create function public.can_view_record(viewer uuid, owner uuid, record_visibility public.visibility)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    viewer is not null
    and (
      viewer = owner
      or (
        not public.is_blocked_between(viewer, owner)
        and (
          (record_visibility = 'public' and public.can_view_profile(viewer, owner))
          or (record_visibility = 'followers' and public.is_accepted_follower(viewer, owner))
        )
      )
    );
$$;

revoke all on function public.is_blocked_between(uuid, uuid) from public, anon;
revoke all on function public.is_accepted_follower(uuid, uuid) from public, anon;
revoke all on function public.can_view_profile(uuid, uuid) from public, anon;
revoke all on function public.can_view_record(uuid, uuid, public.visibility) from public, anon;
grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;
grant execute on function public.is_accepted_follower(uuid, uuid) to authenticated;
grant execute on function public.can_view_profile(uuid, uuid) to authenticated;
grant execute on function public.can_view_record(uuid, uuid, public.visibility) to authenticated;

-- True when the owner has a library entry for this title that the viewer may
-- not see. Reads library_entries without the viewer's RLS (which would hide the
-- very row being checked), so shared collections never leak private titles.
create function public.is_title_hidden_from(viewer uuid, owner uuid, title_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.library_entries le
    where le.user_id = owner
      and le.media_item_id = title_id
      and not public.can_view_record(viewer, le.user_id, le.visibility)
  );
$$;

revoke all on function public.is_title_hidden_from(uuid, uuid, uuid) from public, anon;
grant execute on function public.is_title_hidden_from(uuid, uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Profile + preferences on signup
-- ---------------------------------------------------------------------------
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  base text;
  candidate text;
  attempt integer := 0;
  display text;
  avatar text;
begin
  -- Username: from the email's local part, lowercased and made URL-safe.
  base := lower(coalesce(split_part(new.email, '@', 1), ''));
  base := regexp_replace(base, '[^a-z0-9._]', '', 'g');
  base := regexp_replace(base, '^[._]+|[._]+$', '', 'g');
  if char_length(base) < 3 then
    base := 'viewer' || base;
  end if;
  base := left(base, 18);
  base := regexp_replace(base, '[._]+$', '', 'g');

  candidate := base;
  while exists (select 1 from public.profiles where username = candidate) loop
    attempt := attempt + 1;
    candidate := base || floor(random() * 9000 + 1000)::int::text;
    if attempt > 20 then
      candidate := 'viewer' || replace(left(new.id::text, 13), '-', '');
      exit;
    end if;
  end loop;

  display := left(coalesce(nullif(meta ->> 'full_name', ''), nullif(meta ->> 'name', ''), candidate), 60);
  avatar := meta ->> 'avatar_url';
  if avatar is null or avatar !~ '^https://' then
    avatar := null;
  end if;

  insert into public.profiles (id, username, display_name, avatar_url)
  values (new.id, candidate, display, avatar);

  insert into public.user_preferences (user_id) values (new.id);

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Follow rules: status is decided by the server, never by the requester.
-- ---------------------------------------------------------------------------
create function public.follows_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_blocked_between(new.follower_id, new.followed_id) then
    raise exception 'cannot follow this user' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.profiles
    where id = new.followed_id and profile_visibility = 'public'
  ) then
    new.status := 'accepted';
    new.responded_at := now();
  else
    new.status := 'pending';
    new.responded_at := null;
  end if;
  new.created_at := now();
  return new;
end;
$$;

create trigger follows_before_insert
  before insert on public.follows
  for each row execute function public.follows_before_insert();

-- Only the status may change on update, and only from pending to accepted.
create function public.follows_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.follower_id <> old.follower_id or new.followed_id <> old.followed_id then
    raise exception 'follow participants cannot change' using errcode = '42501';
  end if;
  if not (old.status = 'pending' and new.status = 'accepted') then
    raise exception 'only pending requests can be accepted' using errcode = '42501';
  end if;
  new.responded_at := now();
  new.created_at := old.created_at;
  return new;
end;
$$;

create trigger follows_before_update
  before update on public.follows
  for each row execute function public.follows_before_update();

-- Blocking removes follows in both directions.
create function public.user_blocks_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.follows
  where (follower_id = new.blocker_id and followed_id = new.blocked_id)
     or (follower_id = new.blocked_id and followed_id = new.blocker_id);
  return new;
end;
$$;

create trigger user_blocks_after_insert
  after insert on public.user_blocks
  for each row execute function public.user_blocks_after_insert();

revoke all on function public.follows_before_insert() from public, anon, authenticated;
revoke all on function public.user_blocks_after_insert() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Discovery: find any non-blocked profile by username, returning only the
-- public card (so private profiles can still receive follow requests).
-- ---------------------------------------------------------------------------
create function public.find_profiles(search text, max_results integer default 20)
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
    and p.username like lower(trim(search)) || '%'
    and not public.is_blocked_between(auth.uid(), p.id)
  order by p.username
  limit least(greatest(max_results, 1), 50);
$$;

revoke all on function public.find_profiles(text, integer) from public, anon;
grant execute on function public.find_profiles(text, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.media_items enable row level security;
alter table public.media_sources enable row level security;
alter table public.catalog_cache enable row level security;
alter table public.library_entries enable row level security;
alter table public.watch_events enable row level security;
alter table public.episode_progress enable row level security;
alter table public.custom_collections enable row level security;
alter table public.collection_items enable row level security;
alter table public.profile_favorites enable row level security;
alter table public.follows enable row level security;
alter table public.user_blocks enable row level security;
alter table public.user_reports enable row level security;

-- Anonymous visitors get nothing; catalog_cache is service-role only.
revoke all on all tables in schema public from anon;
revoke all on public.catalog_cache from authenticated;

-- profiles: readable when the viewer may see the profile; writable by its owner.
create policy "profiles: read permitted" on public.profiles
  for select to authenticated
  using (public.can_view_profile((select auth.uid()), id));
create policy "profiles: owner updates" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- user_preferences: owner only.
create policy "preferences: owner reads" on public.user_preferences
  for select to authenticated using (user_id = (select auth.uid()));
create policy "preferences: owner inserts" on public.user_preferences
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "preferences: owner updates" on public.user_preferences
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Catalogue: readable by signed-in users; written only by the service role.
create policy "media_items: signed-in read" on public.media_items
  for select to authenticated using (true);
create policy "media_sources: signed-in read" on public.media_sources
  for select to authenticated using (true);

-- library_entries
create policy "library: read permitted" on public.library_entries
  for select to authenticated
  using (public.can_view_record((select auth.uid()), user_id, visibility));
create policy "library: owner inserts" on public.library_entries
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "library: owner updates" on public.library_entries
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "library: owner deletes" on public.library_entries
  for delete to authenticated using (user_id = (select auth.uid()));

-- watch_events and episode_progress: owner only.
create policy "watch_events: owner all" on public.watch_events
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "episode_progress: owner all" on public.episode_progress
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- custom_collections
create policy "collections: read permitted" on public.custom_collections
  for select to authenticated
  using (public.can_view_record((select auth.uid()), user_id, visibility));
create policy "collections: owner inserts" on public.custom_collections
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "collections: owner updates" on public.custom_collections
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "collections: owner deletes" on public.custom_collections
  for delete to authenticated using (user_id = (select auth.uid()));

-- collection_items: visible when the collection is visible AND the owner's own
-- library entry for that title (if any) is visible too — no private-title leaks.
create policy "collection_items: read permitted" on public.collection_items
  for select to authenticated
  using (
    exists (
      select 1 from public.custom_collections c
      where c.id = collection_id
        and public.can_view_record((select auth.uid()), c.user_id, c.visibility)
        and not public.is_title_hidden_from((select auth.uid()), c.user_id, collection_items.media_item_id)
    )
  );
create policy "collection_items: owner writes" on public.collection_items
  for all to authenticated
  using (
    exists (select 1 from public.custom_collections c
            where c.id = collection_id and c.user_id = (select auth.uid()))
  )
  with check (
    exists (select 1 from public.custom_collections c
            where c.id = collection_id and c.user_id = (select auth.uid()))
  );

-- profile_favorites: visible when the favourite's library entry is visible.
create policy "favorites: read permitted" on public.profile_favorites
  for select to authenticated
  using (
    exists (
      select 1 from public.library_entries le
      where le.id = library_entry_id
        and public.can_view_record((select auth.uid()), le.user_id, le.visibility)
    )
  );
create policy "favorites: owner writes" on public.profile_favorites
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- follows
create policy "follows: read own or visible lists" on public.follows
  for select to authenticated
  using (
    follower_id = (select auth.uid())
    or followed_id = (select auth.uid())
    or (
      status = 'accepted'
      and public.can_view_profile((select auth.uid()), followed_id)
      and public.can_view_profile((select auth.uid()), follower_id)
    )
  );
create policy "follows: request as self" on public.follows
  for insert to authenticated
  with check (follower_id = (select auth.uid()));
create policy "follows: followed user accepts" on public.follows
  for update to authenticated
  using (followed_id = (select auth.uid()))
  with check (followed_id = (select auth.uid()));
create policy "follows: either side removes" on public.follows
  for delete to authenticated
  using (follower_id = (select auth.uid()) or followed_id = (select auth.uid()));

-- user_blocks: blocker only (the blocked user cannot see who blocked them).
create policy "blocks: owner reads" on public.user_blocks
  for select to authenticated using (blocker_id = (select auth.uid()));
create policy "blocks: owner inserts" on public.user_blocks
  for insert to authenticated with check (blocker_id = (select auth.uid()));
create policy "blocks: owner deletes" on public.user_blocks
  for delete to authenticated using (blocker_id = (select auth.uid()));

-- user_reports: reporters file and see their own; nobody else reads them.
create policy "reports: reporter inserts" on public.user_reports
  for insert to authenticated with check (reporter_id = (select auth.uid()) and status = 'open');
create policy "reports: reporter reads own" on public.user_reports
  for select to authenticated using (reporter_id = (select auth.uid()));
