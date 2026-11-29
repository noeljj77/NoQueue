-- Milestone 7: personal statistics. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000000', '71000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'gus@example.test', '{}'),
  ('00000000-0000-0000-0000-000000000000', '72000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hal@example.test', '{}');
insert into public.media_items (id, kind, category, title, runtime_minutes, genres, original_language) values
  ('73000000-0000-0000-0000-000000000001', 'movie', 'general', 'Film', 100, '{Drama,Comedy}', 'ml'),
  ('73000000-0000-0000-0000-000000000002', 'series', 'anime', 'Anime', 20, '{Drama}', 'ja'),
  ('73000000-0000-0000-0000-000000000003', 'series', 'general', 'No Runtime', null, '{}', 'ml'),
  ('73000000-0000-0000-0000-000000000004', 'movie', 'general', 'Planned', 90, '{Horror}', 'en'),
  ('73000000-0000-0000-0000-000000000005', 'movie', 'anime', 'Anime Film', null, '{}', 'ja');
insert into public.library_entries (id, user_id, media_item_id, status, rating, visibility) values
  ('74000000-0000-0000-0000-000000000001', '71000000-0000-0000-0000-000000000000', '73000000-0000-0000-0000-000000000001', 'completed', 8, 'public'),
  ('74000000-0000-0000-0000-000000000002', '71000000-0000-0000-0000-000000000000', '73000000-0000-0000-0000-000000000002', 'watching', null, 'public'),
  ('74000000-0000-0000-0000-000000000003', '71000000-0000-0000-0000-000000000000', '73000000-0000-0000-0000-000000000003', 'completed', 9, 'private'),
  ('74000000-0000-0000-0000-000000000004', '71000000-0000-0000-0000-000000000000', '73000000-0000-0000-0000-000000000004', 'planned', null, 'public'),
  ('74000000-0000-0000-0000-000000000005', '71000000-0000-0000-0000-000000000000', '73000000-0000-0000-0000-000000000005', 'completed', null, 'public');
insert into public.watch_events (user_id, library_entry_id, event_type, season_number, episode_number, watched_at) values
  ('71000000-0000-0000-0000-000000000000', '74000000-0000-0000-0000-000000000001', 'movie_watch', null, null, '2025-03-10 12:00+00'),
  -- 31 Dec 2025 20:00 UTC is already 1 Jan 2026 in India.
  ('71000000-0000-0000-0000-000000000000', '74000000-0000-0000-0000-000000000001', 'movie_watch', null, null, '2025-12-31 20:00+00'),
  ('71000000-0000-0000-0000-000000000000', '74000000-0000-0000-0000-000000000002', 'episode_watch', 1, 1, '2025-03-11 12:00+00'),
  ('71000000-0000-0000-0000-000000000000', '74000000-0000-0000-0000-000000000002', 'episode_watch', 1, 1, '2025-03-12 12:00+00'),
  ('71000000-0000-0000-0000-000000000000', '74000000-0000-0000-0000-000000000002', 'episode_watch', 0, 1, '2025-03-13 12:00+00'),
  ('71000000-0000-0000-0000-000000000000', '74000000-0000-0000-0000-000000000003', 'episode_watch', 1, 1, '2025-04-01 12:00+00');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"71000000-0000-0000-0000-000000000000","role":"authenticated"}', true);
create temp table s as select public.get_my_stats('UTC', 2025) as j;

select is((select j ->> 'titles' from s), '5', 'titles');
select is((select j ->> 'filmsCompleted' from s), '1', 'films exclude anime films');
select is((select j ->> 'seriesCompleted' from s), '1', 'series');
select is((select j ->> 'animeCompleted' from s), '1', 'an anime film counts as anime');
select is((select j ->> 'watching' from s), '1', 'watching');
select is((select j ->> 'uniqueEpisodes' from s), '2', 'a rewatch and a special do not raise unique episodes');
select is((select j ->> 'episodeWatches' from s), '3', 'episode viewings include the rewatch, not the special');
select is((select j ->> 'filmWatches' from s), '2', 'film viewings');
select is((select j ->> 'rewatches' from s), '2', 'rewatches');
select is((select j ->> 'minutes' from s), '260', 'minutes count every timed viewing');
select is((select (j ->> 'timedWatches') || '/' || (j ->> 'watches') from s), '5/6', 'missing runtimes are reported');
select is((select jsonb_array_length(j -> 'months') from s), 12, 'every month is present');
select is((select j -> 'months' -> 2 from s), '{"month":3,"films":1,"episodes":3}'::jsonb, 'March adds up');
select is((select j -> 'months' -> 11 ->> 'films' from s), '1', 'in UTC the late watch is December');
select is((public.get_my_stats('Asia/Kolkata', 2026) -> 'months' -> 0 ->> 'films'), '1', 'in India the same watch is January 2026');
select is((select j -> 'genres' from s), '[{"name":"Drama","count":2},{"name":"Comedy","count":1}]'::jsonb, 'planned titles do not shape taste');
select is((select j -> 'topRated' -> 0 ->> 'title' from s), 'No Runtime', 'highest rated first');
select is((public.get_my_stats('Not/AZone', 2025) -> 'months' -> 11 ->> 'films'), '1', 'an unknown time zone falls back to UTC');

-- Hal can read Gus's public entries once the profile is public; none count as Hal's.
reset role;
update public.profiles set profile_visibility = 'public' where id = '71000000-0000-0000-0000-000000000000';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"72000000-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((public.get_my_stats() ->> 'titles') || '/' || (public.get_my_stats() ->> 'watches'), '0/0', 'another person''s visible titles never count as yours');

select * from finish();
rollback;
