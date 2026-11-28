-- Watch tracking: derived episode progress, rewatch flags, access. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data)
values
  ('00000000-0000-0000-0000-000000000000', '44444444-4444-4444-4444-444444444444', 'authenticated', 'authenticated', 'dana@example.test', '{"full_name":"Dana"}'),
  ('00000000-0000-0000-0000-000000000000', '55555555-5555-5555-5555-555555555555', 'authenticated', 'authenticated', 'eli@example.test', '{"full_name":"Eli"}');

insert into public.media_items (id, kind, category, title, known_episode_count) values
  ('dddddddd-0000-0000-0000-000000000001', 'series', 'anime', 'A Series', 12),
  ('dddddddd-0000-0000-0000-000000000002', 'movie', 'general', 'A Film', null);

insert into public.library_entries (id, user_id, media_item_id, status) values
  ('eeeeeeee-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'dddddddd-0000-0000-0000-000000000001', 'watching'),
  ('eeeeeeee-0000-0000-0000-000000000002', '44444444-4444-4444-4444-444444444444', 'dddddddd-0000-0000-0000-000000000002', 'completed');

-- ---------------------------------------------------------------- Dana, the owner
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}', true);

-- Bulk-mark episodes 1–3, then watch episode 2 again later.
insert into public.watch_events (user_id, library_entry_id, event_type, season_number, episode_number, watched_at) values
  ('44444444-4444-4444-4444-444444444444', 'eeeeeeee-0000-0000-0000-000000000001', 'episode_watch', 1, 1, '2026-11-01 20:00+00'),
  ('44444444-4444-4444-4444-444444444444', 'eeeeeeee-0000-0000-0000-000000000001', 'episode_watch', 1, 2, '2026-11-01 20:30+00'),
  ('44444444-4444-4444-4444-444444444444', 'eeeeeeee-0000-0000-0000-000000000001', 'episode_watch', 1, 3, '2026-11-01 21:00+00');
insert into public.watch_events (user_id, library_entry_id, event_type, season_number, episode_number, watched_at) values
  ('44444444-4444-4444-4444-444444444444', 'eeeeeeee-0000-0000-0000-000000000001', 'episode_watch', 1, 2, '2026-11-20 20:00+00');

select is((select count(*)::int from public.episode_progress where library_entry_id = 'eeeeeeee-0000-0000-0000-000000000001'), 3, 'four watches of three episodes count three unique episodes');
select is((select times_watched from public.episode_progress where library_entry_id = 'eeeeeeee-0000-0000-0000-000000000001' and episode_number = 2), 2, 'a rewatched episode records two viewings');
select is((select count(*)::int from public.watch_events where library_entry_id = 'eeeeeeee-0000-0000-0000-000000000001' and is_rewatch), 1, 'only the later viewing is marked as a rewatch');
select is((select last_watched_at from public.episode_progress where library_entry_id = 'eeeeeeee-0000-0000-0000-000000000001' and episode_number = 2), '2026-11-20 20:00+00'::timestamptz, 'progress keeps the latest viewing date');

-- Move the rewatch before the first viewing: the flags follow the dates.
update public.watch_events set watched_at = '2026-10-01 20:00+00'
where library_entry_id = 'eeeeeeee-0000-0000-0000-000000000001' and episode_number = 2 and watched_at = '2026-11-20 20:00+00';
select is((select is_rewatch from public.watch_events where episode_number = 2 and watched_at = '2026-10-01 20:00+00'), false, 'editing a date to earliest makes it the first viewing');
select is((select first_watched_at from public.episode_progress where library_entry_id = 'eeeeeeee-0000-0000-0000-000000000001' and episode_number = 2), '2026-10-01 20:00+00'::timestamptz, 'progress first date follows the edit');

-- Delete one viewing: count drops, the episode stays watched.
delete from public.watch_events where library_entry_id = 'eeeeeeee-0000-0000-0000-000000000001' and episode_number = 2 and watched_at = '2026-10-01 20:00+00';
select is((select times_watched from public.episode_progress where library_entry_id = 'eeeeeeee-0000-0000-0000-000000000001' and episode_number = 2), 1, 'deleting a viewing lowers the count');
select is((select count(*)::int from public.watch_events where library_entry_id = 'eeeeeeee-0000-0000-0000-000000000001' and is_rewatch), 0, 'the remaining viewing becomes the first');

-- Unmark episode 3 entirely.
delete from public.watch_events where library_entry_id = 'eeeeeeee-0000-0000-0000-000000000001' and episode_number = 3;
select is((select count(*)::int from public.episode_progress where library_entry_id = 'eeeeeeee-0000-0000-0000-000000000001'), 2, 'unmarking an episode removes it from progress');

-- Films: second watch is a rewatch; episode fields are rejected.
insert into public.watch_events (user_id, library_entry_id, event_type, watched_at) values
  ('44444444-4444-4444-4444-444444444444', 'eeeeeeee-0000-0000-0000-000000000002', 'movie_watch', '2026-01-01 20:00+00'),
  ('44444444-4444-4444-4444-444444444444', 'eeeeeeee-0000-0000-0000-000000000002', 'movie_watch', '2026-06-01 20:00+00');
select is((select count(*)::int from public.watch_events where library_entry_id = 'eeeeeeee-0000-0000-0000-000000000002' and is_rewatch), 1, 'a film watched twice has one rewatch');
select throws_ok(
  $$insert into public.watch_events (user_id, library_entry_id, event_type, season_number, episode_number) values ('44444444-4444-4444-4444-444444444444', 'eeeeeeee-0000-0000-0000-000000000002', 'episode_watch', 1, 1)$$,
  '23514', null, 'a film cannot have episode watches');
select throws_ok(
  $$insert into public.watch_events (user_id, library_entry_id, event_type) values ('44444444-4444-4444-4444-444444444444', 'eeeeeeee-0000-0000-0000-000000000001', 'movie_watch')$$,
  '23514', null, 'a series cannot have film watches');
select throws_ok(
  $$insert into public.watch_events (user_id, library_entry_id, event_type, season_number, episode_number) values ('44444444-4444-4444-4444-444444444444', 'eeeeeeee-0000-0000-0000-000000000001', 'episode_watch', null, 4)$$,
  '23514', null, 'an episode watch needs a season');
select throws_ok(
  $$insert into public.watch_events (user_id, library_entry_id, event_type, watched_at) values ('44444444-4444-4444-4444-444444444444', 'eeeeeeee-0000-0000-0000-000000000002', 'movie_watch', now() + interval '3 days')$$,
  '23514', null, 'watch dates cannot be in the future');
select throws_ok(
  $$insert into public.episode_progress (user_id, library_entry_id, season_number, episode_number) values ('44444444-4444-4444-4444-444444444444', 'eeeeeeee-0000-0000-0000-000000000001', 1, 9)$$,
  '42501', null, 'users cannot write episode progress directly');

-- ---------------------------------------------------------------- Eli, another user
select set_config('request.jwt.claims', '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}', true);
select is((select count(*)::int from public.watch_events where user_id = '44444444-4444-4444-4444-444444444444'), 0, 'another user sees none of the watch history');
select throws_ok(
  $$insert into public.watch_events (user_id, library_entry_id, event_type, season_number, episode_number) values ('55555555-5555-5555-5555-555555555555', 'eeeeeeee-0000-0000-0000-000000000001', 'episode_watch', 1, 5)$$,
  null, null, 'another user cannot log watches on someone else''s entry');

select * from finish();
rollback;
