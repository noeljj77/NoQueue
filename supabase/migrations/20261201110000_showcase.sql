-- The showcase: up to four named shelves of finished titles, arranged by their
-- owner, on their profile and (if they choose) at a public link.

create table public.showcases (
  user_id uuid primary key references auth.users (id) on delete cascade,
  /* The public link. Off until its owner turns it on. */
  link_enabled boolean not null default false
);

create table public.showcase_shelves (
  user_id uuid not null references public.showcases (user_id) on delete cascade,
  position smallint not null check (position between 1 and 4),
  name text not null check (char_length(name) between 1 and 40),
  primary key (user_id, position)
);

create table public.showcase_spines (
  user_id uuid not null,
  library_entry_id uuid not null,
  shelf smallint not null,
  position smallint not null check (position between 1 and 24),
  color text not null check (color ~ '^#[0-9a-f]{6}$'),
  height smallint not null check (height between 60 and 98),
  lettering text not null check (lettering in ('both', 'title', 'original')),
  face_out boolean not null default false,
  primary key (user_id, library_entry_id),
  unique (user_id, shelf, position),
  foreign key (user_id, shelf) references public.showcase_shelves (user_id, position) on delete cascade,
  -- Only their own entries; removing one from the library takes its spine too.
  foreign key (library_entry_id, user_id) references public.library_entries (id, user_id) on delete cascade
);
create index showcase_spines_entry_idx on public.showcase_spines (library_entry_id);

alter table public.showcases enable row level security;
alter table public.showcase_shelves enable row level security;
alter table public.showcase_spines enable row level security;
-- The tables belong to their owner alone. Everyone else goes through get_showcase.
revoke all on public.showcases, public.showcase_shelves, public.showcase_spines from anon;
create policy "showcases: owner" on public.showcases for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "showcase shelves: owner" on public.showcase_shelves for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "showcase spines: owner" on public.showcase_spines for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

/*
 * Saves the whole arrangement, or nothing.
 * shelves: [{ "name": "...", "spines": [{ "entry": uuid, "color": "#rrggbb",
 *   "height": 60-98, "lettering": "both", "face_out": false }] }]
 */
create function public.save_showcase(shelves jsonb)
returns void
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  if shelves is null or jsonb_typeof(shelves) <> 'array' or jsonb_array_length(shelves) not between 1 and 4 then
    raise exception 'a showcase has one to four shelves' using errcode = '22023';
  end if;
  -- The lock keeps two saves (two tabs) from interleaving.
  insert into public.showcases (user_id) values (me) on conflict do nothing;
  perform 1 from public.showcases where user_id = me for update;
  delete from public.showcase_shelves where user_id = me;
  insert into public.showcase_shelves (user_id, position, name)
  select me, s.ord::smallint, s.value ->> 'name'
  from jsonb_array_elements(shelves) with ordinality as s (value, ord);
  insert into public.showcase_spines (user_id, library_entry_id, shelf, position, color, height, lettering, face_out)
  select me, (b.value ->> 'entry')::uuid, s.ord::smallint, b.ord::smallint, b.value ->> 'color',
    (b.value ->> 'height')::smallint, b.value ->> 'lettering', coalesce((b.value ->> 'face_out')::boolean, false)
  from jsonb_array_elements(shelves) with ordinality as s (value, ord)
  cross join lateral jsonb_array_elements(coalesce(s.value -> 'spines', '[]'::jsonb)) with ordinality as b (value, ord);
end;
$$;
revoke all on function public.save_showcase(jsonb) from public, anon;
grant execute on function public.save_showcase(jsonb) to authenticated;

/*
 * A showcase as the caller may see it, or null. Open to signed-out visitors.
 *   - Signed out: only with the link on, and only Public titles.
 *   - Signed in: titles they could see on the profile anyway, plus Public ones
 *     when the link is on (they could open it signed out).
 *   - Blocked either way, or not set up: nothing.
 * Never ratings, notes, episodes or dates; entry ids and visibility only for the owner.
 */
create function public.get_showcase(target_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  viewer uuid := auth.uid();
  owner record;
  result jsonb;
begin
  select p.id, p.username, p.display_name, s.link_enabled into owner
  from public.profiles p
  join public.showcases s on s.user_id = p.id
  where p.username = lower(trim(target_username)) and (p.is_set_up or p.id = viewer);
  if not found then
    return null;
  end if;
  if viewer is null and not owner.link_enabled then
    return null;
  end if;
  if viewer is not null and viewer <> owner.id and private.is_blocked_between(viewer, owner.id) then
    return null;
  end if;

  select jsonb_agg(jsonb_build_object('name', x.name, 'spines', x.spines) order by x.position) into result
  from (
    select sh.position, sh.name, coalesce(jsonb_agg(
      jsonb_build_object(
        'title', mi.title, 'original_title', mi.original_title, 'original_language', mi.original_language,
        'poster_url', mi.poster_url, 'color', b.color, 'height', b.height, 'lettering', b.lettering,
        'face_out', b.face_out,
        'key', coalesce((
          select ms.provider || '-' || ms.provider_media_type || '-' || ms.provider_item_id
          from public.media_sources ms where ms.media_item_id = mi.id order by ms.created_at limit 1
        ), mi.id::text))
        || case when viewer = owner.id
             then jsonb_build_object('entry', le.id, 'visibility', le.visibility, 'completed', le.status = 'completed')
             else '{}'::jsonb end
      order by b.position) filter (where mi.id is not null), '[]'::jsonb) as spines
    from public.showcase_shelves sh
    left join public.showcase_spines b on b.user_id = sh.user_id and b.shelf = sh.position
    left join public.library_entries le on le.id = b.library_entry_id
      and (
        viewer = owner.id
        or (le.status = 'completed' and (
          (viewer is not null and private.can_view_record(viewer, le.user_id, le.visibility))
          or (owner.link_enabled and le.visibility = 'public')
        ))
      )
    left join public.media_items mi on mi.id = le.media_item_id
    where sh.user_id = owner.id
    group by sh.position, sh.name
  ) x
  where viewer = owner.id or jsonb_array_length(x.spines) > 0;

  if result is null then
    return null;
  end if;
  return jsonb_build_object('username', owner.username, 'display_name', owner.display_name, 'shelves', result)
    || case when viewer = owner.id then jsonb_build_object('link_enabled', owner.link_enabled) else '{}'::jsonb end;
end;
$$;
revoke all on function public.get_showcase(text) from public;
grant execute on function public.get_showcase(text) to anon, authenticated;

-- A profile section for it.
create or replace function public.profile_layout_is_valid(layout jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  sections constant text[] := array[
    'hero', 'showcase', 'top10', 'currently_watching', 'recently_completed',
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
