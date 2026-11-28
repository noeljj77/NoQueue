-- NoQueue core schema.
-- Identity comes from auth.users. Every user-owned table gets RLS in the next
-- migration. Catalogue tables (media_items, media_sources, catalog_cache) are
-- written only by trusted server code (Edge Functions with the service role).

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.profile_visibility as enum ('private', 'public');
create type public.visibility as enum ('private', 'followers', 'public');
create type public.library_status as enum ('planned', 'watching', 'completed', 'on_hold', 'dropped');
create type public.media_kind as enum ('movie', 'series');
create type public.media_category as enum ('general', 'anime');
create type public.watch_event_type as enum ('movie_watch', 'episode_watch');
create type public.follow_status as enum ('pending', 'accepted');
create type public.theme_mode as enum ('dark', 'light', 'system');
create type public.report_status as enum ('open', 'reviewed', 'dismissed');

-- ---------------------------------------------------------------------------
-- Shared trigger: updated_at
-- ---------------------------------------------------------------------------
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles and preferences
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- 3–24 chars, lowercase, URL-safe; starts and ends with a letter or digit.
  username text not null unique
    check (username ~ '^[a-z0-9][a-z0-9._]{1,22}[a-z0-9]$'),
  display_name text not null check (char_length(display_name) between 1 and 60),
  bio text check (char_length(bio) <= 300),
  avatar_url text check (avatar_url ~ '^https://'),
  banner_url text check (banner_url ~ '^https://'),
  profile_visibility public.profile_visibility not null default 'private',
  -- Curated palette only; never arbitrary CSS.
  accent_theme text not null default 'amber'
    check (accent_theme in ('amber', 'marquee', 'sage', 'steel', 'plum')),
  profile_layout jsonb not null default jsonb_build_object(
    'sections', jsonb_build_array(
      'hero', 'top10', 'currently_watching', 'recently_completed',
      'favourite_anime', 'favourite_movies', 'collections', 'activity', 'stats'
    ),
    'hidden', jsonb_build_array('activity', 'stats'),
    'poster_wall', false
  ),
  show_stats boolean not null default false,
  show_activity boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create table public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  ratings_enabled boolean not null default true,
  default_entry_visibility public.visibility not null default 'private',
  theme_mode public.theme_mode not null default 'dark',
  timezone text not null default 'UTC' check (char_length(timezone) between 1 and 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger user_preferences_updated_at before update on public.user_preferences
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------------
create table public.media_items (
  id uuid primary key default gen_random_uuid(),
  kind public.media_kind not null,
  category public.media_category not null default 'general',
  title text not null check (char_length(title) between 1 and 300),
  original_title text check (char_length(original_title) <= 300),
  overview text check (char_length(overview) <= 5000),
  release_date date,
  release_year smallint check (release_year between 1870 and 2100),
  original_language text check (original_language ~ '^[a-z]{2,3}$'),
  origin_countries text[] not null default '{}',
  genres text[] not null default '{}',
  poster_url text check (poster_url ~ '^https://'),
  backdrop_url text check (backdrop_url ~ '^https://'),
  runtime_minutes integer check (runtime_minutes > 0),
  known_season_count integer check (known_season_count >= 0),
  known_episode_count integer check (known_episode_count >= 0),
  -- Non-critical provider-specific fields. Never relied on by the UI.
  metadata jsonb not null default '{}',
  -- Titles added by hand when no provider has them.
  is_manual boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index media_items_kind_category_idx on public.media_items (kind, category);
create index media_items_language_idx on public.media_items (original_language);

create trigger media_items_updated_at before update on public.media_items
  for each row execute function public.set_updated_at();

create table public.media_sources (
  id uuid primary key default gen_random_uuid(),
  media_item_id uuid not null references public.media_items (id) on delete cascade,
  provider text not null check (provider ~ '^[a-z0-9_]{2,32}$'),
  provider_item_id text not null check (char_length(provider_item_id) between 1 and 128),
  provider_media_type text not null check (char_length(provider_media_type) between 1 and 32),
  external_url text check (external_url ~ '^https://'),
  provider_metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  unique (provider, provider_item_id, provider_media_type)
);

create index media_sources_media_item_idx on public.media_sources (media_item_id);

-- Provider response cache. Service role only (no RLS policies are granted).
create table public.catalog_cache (
  cache_key text primary key check (char_length(cache_key) between 1 and 512),
  provider text not null,
  response jsonb not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index catalog_cache_expires_idx on public.catalog_cache (expires_at);

-- ---------------------------------------------------------------------------
-- Library and watch tracking
-- ---------------------------------------------------------------------------
create table public.library_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  media_item_id uuid not null references public.media_items (id) on delete restrict,
  status public.library_status not null default 'planned',
  started_at date,
  completed_at date,
  -- Season 0 holds specials; numbers are stored exactly as the provider gives them.
  current_season_number integer check (current_season_number >= 0),
  current_episode_number integer check (current_episode_number >= 0),
  -- Whole numbers 1–10; null means unrated, never zero.
  rating smallint check (rating between 1 and 10),
  review text check (char_length(review) <= 5000),
  review_has_spoilers boolean not null default false,
  is_favorite boolean not null default false,
  visibility public.visibility not null default 'private',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, media_item_id),
  -- Lets child tables prove they belong to the same user (composite FKs below).
  unique (id, user_id),
  check (completed_at is null or started_at is null or completed_at >= started_at)
);

create index library_entries_user_status_idx on public.library_entries (user_id, status);
create index library_entries_user_updated_idx on public.library_entries (user_id, updated_at desc);
create index library_entries_media_item_idx on public.library_entries (media_item_id);

create trigger library_entries_updated_at before update on public.library_entries
  for each row execute function public.set_updated_at();

-- Every actual watch or rewatch.
create table public.watch_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  library_entry_id uuid not null,
  event_type public.watch_event_type not null,
  season_number integer check (season_number >= 0),
  episode_number integer check (episode_number >= 0),
  watched_at timestamptz not null default now(),
  is_rewatch boolean not null default false,
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  foreign key (library_entry_id, user_id)
    references public.library_entries (id, user_id) on delete cascade,
  check (
    (event_type = 'episode_watch' and episode_number is not null)
    or (event_type = 'movie_watch' and season_number is null and episode_number is null)
  )
);

create index watch_events_user_watched_idx on public.watch_events (user_id, watched_at desc);
create index watch_events_entry_idx on public.watch_events (library_entry_id);

-- Unique episodes watched per entry. Rewatches bump times_watched, never the count.
create table public.episode_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  library_entry_id uuid not null,
  season_number integer not null check (season_number >= 0),
  episode_number integer not null check (episode_number >= 0),
  first_watched_at timestamptz not null default now(),
  last_watched_at timestamptz not null default now(),
  times_watched integer not null default 1 check (times_watched >= 1),
  foreign key (library_entry_id, user_id)
    references public.library_entries (id, user_id) on delete cascade,
  unique (library_entry_id, season_number, episode_number),
  check (last_watched_at >= first_watched_at)
);

create index episode_progress_user_idx on public.episode_progress (user_id);

-- ---------------------------------------------------------------------------
-- Collections and favourites
-- ---------------------------------------------------------------------------
create table public.custom_collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text check (char_length(description) <= 500),
  emoji text check (char_length(emoji) <= 8),
  cover_media_item_id uuid references public.media_items (id) on delete set null,
  visibility public.visibility not null default 'private',
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index custom_collections_user_idx on public.custom_collections (user_id, position);

create trigger custom_collections_updated_at before update on public.custom_collections
  for each row execute function public.set_updated_at();

create table public.collection_items (
  collection_id uuid not null references public.custom_collections (id) on delete cascade,
  media_item_id uuid not null references public.media_items (id) on delete restrict,
  position integer not null default 0,
  added_at timestamptz not null default now(),
  primary key (collection_id, media_item_id)
);

create index collection_items_position_idx on public.collection_items (collection_id, position);

-- Top 10: positions 1–10, each used once, so at most ten rows per user.
create table public.profile_favorites (
  user_id uuid not null references auth.users (id) on delete cascade,
  library_entry_id uuid not null,
  position smallint not null check (position between 1 and 10),
  created_at timestamptz not null default now(),
  primary key (user_id, position),
  unique (user_id, library_entry_id),
  foreign key (library_entry_id, user_id)
    references public.library_entries (id, user_id) on delete cascade
);

-- ---------------------------------------------------------------------------
-- Social: follows, blocks, reports
-- ---------------------------------------------------------------------------
create table public.follows (
  follower_id uuid not null references auth.users (id) on delete cascade,
  followed_id uuid not null references auth.users (id) on delete cascade,
  status public.follow_status not null default 'pending',
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);

create index follows_followed_idx on public.follows (followed_id, status);

create table public.user_blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create index user_blocks_blocked_idx on public.user_blocks (blocked_id);

create table public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete cascade,
  reported_user_id uuid not null references auth.users (id) on delete cascade,
  content_type text not null check (content_type in ('profile', 'library_entry', 'collection')),
  content_id uuid,
  reason text not null check (char_length(reason) between 1 and 1000),
  status public.report_status not null default 'open',
  created_at timestamptz not null default now(),
  check (reporter_id <> reported_user_id)
);

create index user_reports_reporter_idx on public.user_reports (reporter_id);
