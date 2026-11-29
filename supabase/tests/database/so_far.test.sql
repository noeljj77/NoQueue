-- "How far have you watched?" Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000000', '91000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'lou@example.test', '{}'),
  ('00000000-0000-0000-0000-000000000000', '92000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'max@example.test', '{}');
update public.profiles set profile_visibility = 'public', show_activity = true where id = '91000000-0000-0000-0000-000000000000';
insert into public.media_items (id, kind, title, runtime_minutes) values
  ('93000000-0000-0000-0000-000000000001', 'series', 'Show', 30),
  ('93000000-0000-0000-0000-000000000002', 'movie', 'Film', 90);
insert into public.library_entries (id, user_id, media_item_id, status, visibility) values
  ('94000000-0000-0000-0000-000000000001', '91000000-0000-0000-0000-000000000000', '93000000-0000-0000-0000-000000000001', 'completed', 'public'),
  ('94000000-0000-0000-0000-000000000002', '91000000-0000-0000-0000-000000000000', '93000000-0000-0000-0000-000000000002', 'completed', 'public');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"91000000-0000-0000-0000-000000000000","role":"authenticated"}', true);

-- A viewing logged by hand, and a special, that must survive everything below.
insert into public.watch_events (user_id, library_entry_id, event_type, season_number, episode_number, watched_at) values
  ('91000000-0000-0000-0000-000000000000', '94000000-0000-0000-0000-000000000001', 'episode_watch', 1, 2, '2020-01-02 12:00+00'),
  ('91000000-0000-0000-0000-000000000000', '94000000-0000-0000-0000-000000000001', 'episode_watch', 0, 1, '2020-01-03 12:00+00');

select lives_ok($$select public.set_watched_so_far('94000000-0000-0000-0000-000000000001', '{1,1,1,2}', '{1,2,3,1}')$$, 'marks episodes');
select is((select count(*)::int from public.episode_progress where season_number > 0), 4, 'every listed episode counts as watched');
select is((select count(*)::int from public.watch_events where undated), 3, 'an episode already watched is not marked again');
select is((select array[current_season_number, current_episode_number] from public.library_entries where id = '94000000-0000-0000-0000-000000000001'), array[2, 1], 'the position is the last one');
select is((select count(*)::int from public.watch_events where is_rewatch), 0, 'nothing becomes a rewatch');
select lives_ok($$select public.set_watched_so_far('94000000-0000-0000-0000-000000000001', '{1,1,1,2}', '{1,2,3,1}')$$, 'answering the same again is harmless');
select is((select count(*)::int from public.watch_events), 5, 'and adds nothing');

create temp table s as select public.get_my_stats('UTC') as j;
select is((select j ->> 'uniqueEpisodes' from s), '4', 'totals include them');
select is((select j ->> 'minutes' from s), '150', 'so does time watched');
select is((select j -> 'years' from s), '[{"year":2020,"watches":2}]'::jsonb, 'the yearly chart does not');
select is((select sum((m ->> 'episodes')::int)::int from s, jsonb_array_elements(j -> 'months') m), 0, 'nor does this year''s monthly chart');
select is((select count(*)::int from public.get_profile_activity('91000000-0000-0000-0000-000000000000')), 2, 'nor does activity');

-- A viewing logged later is the rewatch, even when dated in the past.
insert into public.watch_events (user_id, library_entry_id, event_type, season_number, episode_number, watched_at)
values ('91000000-0000-0000-0000-000000000000', '94000000-0000-0000-0000-000000000001', 'episode_watch', 1, 1, '2019-01-01 12:00+00');
select is((select array_agg(undated order by undated) from public.watch_events where season_number = 1 and episode_number = 1 and is_rewatch), array[false], 'a viewing logged after marking is the rewatch');
delete from public.watch_events where watched_at = '2019-01-01 12:00+00';

select lives_ok($$select public.set_watched_so_far('94000000-0000-0000-0000-000000000001', '{1}', '{1}')$$, 'the answer can go back');
select is((select array_agg(season_number || ':' || episode_number order by season_number, episode_number) from public.episode_progress), array['0:1', '1:1', '1:2'], 'later marks go; a logged viewing and a special stay');
select lives_ok($$select public.set_watched_so_far('94000000-0000-0000-0000-000000000001', '{}', '{}')$$, 'not started is an answer too');
select is((select current_episode_number from public.library_entries where id = '94000000-0000-0000-0000-000000000001'), null, 'and clears the position');
select throws_ok($$select public.set_watched_so_far('94000000-0000-0000-0000-000000000001', '{1}', '{1,2}')$$, '22023', null, 'lists must match');
select throws_ok($$insert into public.watch_events (user_id, library_entry_id, event_type, undated) values ('91000000-0000-0000-0000-000000000000', '94000000-0000-0000-0000-000000000002', 'movie_watch', true)$$, '23514', null, 'films have no undated marks');

select set_config('request.jwt.claims', '{"sub":"92000000-0000-0000-0000-000000000000","role":"authenticated"}', true);
select throws_ok($$select public.set_watched_so_far('94000000-0000-0000-0000-000000000001', '{1}', '{9}')$$, null, null, 'nobody marks episodes in another library');
select throws_ok($$select public.set_watched_so_far('94000000-0000-0000-0000-000000000001', '{}', '{}')$$, '42501', null, 'nor clears them');

select * from finish();
rollback;
