-- Milestone 7: personal statistics. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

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
  ('71000000-0000-0000-0000-000000000000', '74000000-0000-0000-0000-000000000001', 'movie_watch', null, null, '2025-12-31 20:00+00'),
  ('71000000-0000-0000-0000-000000000000', '74000000-0000-0000-0000-000000000002', 'episode_watch', 1, 1, '2025-03-11 12:00+00'),
  ('71000000-0000-0000-0000-000000000000', '74000000-0000-0000-0000-000000000002', 'episode_watch', 1, 1, '2025-03-12 12:00+00'),
  ('71000000-0000-0000-0000-000000000000', '74000000-0000-0000-0000-000000000002', 'episode_watch', 0, 1, '2025-03-13 12:00+00'),
  ('71000000-0000-0000-0000-000000000000', '74000000-0000-0000-0000-000000000003', 'episode_watch', 1, 1, '2025-04-01 12:00+00');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"71000000-0000-0000-0000-000000000000","role":"authenticated"}', true);
create temp table s as select public.get_my_stats() as j;

select is((select j ->> 'titles' from s), '5', 'titles');
select is((select j ->> 'filmsCompleted' from s), '1', 'films exclude anime films');
select is((select j ->> 'seriesCompleted' from s), '1', 'series');
select is((select j ->> 'animeCompleted' from s), '1', 'an anime film counts as anime');
select is((select j ->> 'watching' from s), '1', 'watching');
select is((select j ->> 'uniqueEpisodes' from s), '2', 'a rewatch and a special do not raise unique episodes');
select is((select j ->> 'minutes' from s), '260', 'minutes count every timed viewing');
select is((select (j ->> 'timedWatches') || '/' || (j ->> 'watches') from s), '5/7', 'missing runtimes are reported; a completed film needs no logged viewing');
select is((select count(*)::int from s, jsonb_object_keys(j) k where k ~ 'month|year|date|rewatch'), 0, 'nothing about when');
delete from public.watch_events where event_type = 'movie_watch';
select is((public.get_my_stats() ->> 'minutes'), '160', 'a completed film counts once on its own');
update public.library_entries set status = 'watching' where id = '74000000-0000-0000-0000-000000000001';
select is((public.get_my_stats() ->> 'minutes'), '60', 'and not before it is completed');
update public.library_entries set status = 'completed' where id = '74000000-0000-0000-0000-000000000001';
select is((select public.get_profile_stats('71000000-0000-0000-0000-000000000000') - 'titles' - 'completed'), '{"films": 2, "hours": 3, "episodes": 2}'::jsonb, 'shared statistics agree: 160 minutes is 3 hours');
select is((select j -> 'genres' from s), '[{"name":"Drama","count":2},{"name":"Comedy","count":1}]'::jsonb, 'planned titles do not shape taste');
select is((select j -> 'topRated' -> 0 ->> 'title' from s), 'No Runtime', 'highest rated first');

-- Hal can read Gus's public entries once the profile is public; none count as Hal's.
reset role;
update public.profiles set profile_visibility = 'public' where id = '71000000-0000-0000-0000-000000000000';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"72000000-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((public.get_my_stats() ->> 'titles') || '/' || (public.get_my_stats() ->> 'watches'), '0/0', 'another person''s visible titles never count as yours');

select * from finish();
rollback;
