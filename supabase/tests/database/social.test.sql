-- Milestone 6: profiles, follows, Top 10, collections, stats, activity, blocks.
-- Run with: npx supabase test db
-- Dee (D) owns everything under test; Eli (E) is a follower; Fay (F) a stranger.
begin;
create extension if not exists pgtap with schema extensions;
select plan(44);

create function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

-- ---------------------------------------------------------------- setup (as postgres)
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000000', 'd0000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'dee@example.test', '{"full_name":"Dee"}'),
  ('00000000-0000-0000-0000-000000000000', 'e0000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'eli@example.test', '{"full_name":"Eli"}'),
  ('00000000-0000-0000-0000-000000000000', 'f0000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'fay@example.test', '{"full_name":"Fay"}');

-- As if each had chosen a name: the part of their address before the @.
update public.profiles p set username = case when char_length(split_part(u.email, '@', 1)) < 3 then split_part(u.email, '@', 1) || 'xx' else split_part(u.email, '@', 1) end,
  display_name = coalesce(u.raw_user_meta_data ->> 'full_name', p.display_name), is_set_up = true
from auth.users u where u.id = p.id and u.email like '%@example.test' and not p.is_set_up and p.username like 'viewer%';

insert into public.media_items (id, kind, category, title, runtime_minutes) values
  ('a6000000-0000-0000-0000-000000000001', 'movie', 'general', 'Secret Film', 120),
  ('a6000000-0000-0000-0000-000000000002', 'movie', 'general', 'Shared Film', 90),
  ('a6000000-0000-0000-0000-000000000003', 'series', 'anime', 'Friends Show', 24),
  ('a6000000-0000-0000-0000-000000000004', 'movie', 'general', 'Not In Library', null);

insert into public.library_entries (id, user_id, media_item_id, status, visibility, is_favorite) values
  ('b6000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000000', 'a6000000-0000-0000-0000-000000000001', 'completed', 'private', true),
  ('b6000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000000', 'a6000000-0000-0000-0000-000000000002', 'completed', 'public', true),
  ('b6000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000000', 'a6000000-0000-0000-0000-000000000003', 'watching', 'followers', false),
  ('b6000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000000', 'a6000000-0000-0000-0000-000000000002', 'planned', 'public', false);

insert into public.watch_events (user_id, library_entry_id, event_type, season_number, episode_number, watched_at) values
  ('d0000000-0000-0000-0000-000000000000', 'b6000000-0000-0000-0000-000000000001', 'movie_watch', null, null, now() - interval '3 days'),
  ('d0000000-0000-0000-0000-000000000000', 'b6000000-0000-0000-0000-000000000002', 'movie_watch', null, null, now() - interval '2 days'),
  ('d0000000-0000-0000-0000-000000000000', 'b6000000-0000-0000-0000-000000000003', 'episode_watch', 1, 1, now() - interval '1 day');

-- ---------------------------------------------------------------- layout and image rules
select throws_ok(
  $$update public.profiles set profile_layout = '{"sections":["hero","<script>"]}' where id = 'd0000000-0000-0000-0000-000000000000'$$,
  '23514', null, 'unknown profile sections are rejected');
select throws_ok(
  $$update public.profiles set profile_layout = '{"sections":["hero","hero"]}' where id = 'd0000000-0000-0000-0000-000000000000'$$,
  '23514', null, 'duplicate profile sections are rejected');
select throws_ok(
  $$update public.profiles set profile_layout = '{"sections":["hero"],"poster_wall":"yes"}' where id = 'd0000000-0000-0000-0000-000000000000'$$,
  '23514', null, 'poster_wall must be a boolean');
select throws_ok(
  $$update public.profiles set profile_layout = '{"sections":["hero"],"css":"body{}"}' where id = 'd0000000-0000-0000-0000-000000000000'$$,
  '23514', null, 'unknown layout keys are rejected');
select lives_ok(
  $$update public.profiles set profile_layout = '{"sections":["top10","hero","collections"],"hidden":["collections"],"stats":["titles"],"poster_wall":true}' where id = 'd0000000-0000-0000-0000-000000000000'$$,
  'a valid layout saves');
select throws_ok(
  $$update public.profiles set accent_theme = 'hotpink' where id = 'd0000000-0000-0000-0000-000000000000'$$,
  '23514', null, 'accent themes come from the curated palette only');
select lives_ok(
  $$update public.profiles set avatar_url = 'http://127.0.0.1:54321/storage/v1/object/public/profile-media/d/a.png' where id = 'd0000000-0000-0000-0000-000000000000'$$,
  'local storage image URLs are allowed');
select throws_ok(
  $$update public.profiles set banner_url = 'http://example.com/a.png' where id = 'd0000000-0000-0000-0000-000000000000'$$,
  '23514', null, 'plain http image URLs elsewhere are rejected');
select throws_ok(
  $$update public.profiles set username = 'admin' where id = 'd0000000-0000-0000-0000-000000000000'$$,
  '23514', null, 'reserved usernames are rejected');

update public.profiles set bio = 'Dee bio', profile_layout = '{"sections":["hero","top10","stats"],"hidden":[],"stats":["titles","films"],"poster_wall":false}'
where id = 'd0000000-0000-0000-0000-000000000000';

-- ---------------------------------------------------------------- Eli, Dee still private
set local role authenticated;
select pg_temp.as_user('e0000000-0000-0000-0000-000000000000');

select is(
  (select row(can_view, bio, profile_layout, followers_count)::text from public.get_profile_card('dee')),
  row(false, null::text, null::jsonb, null::int)::text,
  'a private profile card shows only name and avatar to strangers');
select is((select count(*)::int from public.get_shared_entries('d0000000-0000-0000-0000-000000000000')), 0,
  'no entries of a private profile are visible to non-followers');
select is(public.get_profile_stats('d0000000-0000-0000-0000-000000000000'), null, 'stats are hidden from non-followers');
select is((select count(*)::int from public.get_follow_list('d0000000-0000-0000-0000-000000000000', 'followers')), 0,
  'follower lists of a private profile are hidden');

insert into public.follows (follower_id, followed_id) values ('e0000000-0000-0000-0000-000000000000', 'd0000000-0000-0000-0000-000000000000');
select is((select follow_status::text from public.get_profile_card('dee')), 'pending', 'following a private profile creates a request');

-- ---------------------------------------------------------------- Dee goes public
select pg_temp.as_user('d0000000-0000-0000-0000-000000000000');
select is((select count(*)::int from public.get_my_follow_requests() where direction = 'incoming'), 1, 'the owner sees incoming requests');
update public.profiles set profile_visibility = 'public' where id = 'd0000000-0000-0000-0000-000000000000';
select is((select count(*)::int from public.get_my_follow_requests()), 0, 'going public accepts pending requests');

select lives_ok(
  $$select public.set_profile_favorites(array['b6000000-0000-0000-0000-000000000002','b6000000-0000-0000-0000-000000000001']::uuid[])$$,
  'the owner sets their Top 10');
select is(
  (select array_agg(library_entry_id order by position)::text from public.profile_favorites where user_id = 'd0000000-0000-0000-0000-000000000000'),
  '{b6000000-0000-0000-0000-000000000002,b6000000-0000-0000-0000-000000000001}',
  'Top 10 keeps the given order');
select lives_ok(
  $$select public.set_profile_favorites(array['b6000000-0000-0000-0000-000000000001','b6000000-0000-0000-0000-000000000002']::uuid[])$$,
  'the owner reorders their Top 10');
select is((select library_entry_id::text from public.profile_favorites where user_id = 'd0000000-0000-0000-0000-000000000000' and position = 1),
  'b6000000-0000-0000-0000-000000000001', 'reordering swaps positions');
select throws_ok(
  $$select public.set_profile_favorites(array['b6000000-0000-0000-0000-000000000004']::uuid[])$$,
  '23503', null, 'someone else''s entry cannot go in your Top 10');
select throws_ok(
  $$select public.set_profile_favorites(array(select gen_random_uuid() from generate_series(1, 11)))$$,
  '22023', null, 'Top 10 holds at most ten titles');

insert into public.custom_collections (id, user_id, name, visibility) values
  ('c6000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000000', 'Open shelf', 'public'),
  ('c6000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000000', 'Diary shelf', 'private'),
  ('c6000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000000', 'Friends shelf', 'followers');
insert into public.collection_items (collection_id, media_item_id) values
  ('c6000000-0000-0000-0000-000000000001', 'a6000000-0000-0000-0000-000000000001'),
  ('c6000000-0000-0000-0000-000000000001', 'a6000000-0000-0000-0000-000000000002'),
  ('c6000000-0000-0000-0000-000000000001', 'a6000000-0000-0000-0000-000000000004');
select is(
  (select array_agg(position order by position)::text from public.custom_collections where user_id = 'd0000000-0000-0000-0000-000000000000'),
  '{1,2,3}', 'new collections go to the end');
select is(
  (select array_agg(media_item_id order by position)::text from public.collection_items where collection_id = 'c6000000-0000-0000-0000-000000000001'),
  '{a6000000-0000-0000-0000-000000000001,a6000000-0000-0000-0000-000000000002,a6000000-0000-0000-0000-000000000004}',
  'new collection items go to the end');
select public.reorder_collection_items('c6000000-0000-0000-0000-000000000001',
  array['a6000000-0000-0000-0000-000000000004','a6000000-0000-0000-0000-000000000001','a6000000-0000-0000-0000-000000000002']::uuid[]);
select is((select media_item_id::text from public.collection_items where collection_id = 'c6000000-0000-0000-0000-000000000001' and position = 1),
  'a6000000-0000-0000-0000-000000000004', 'the owner reorders collection items');

select lives_ok($$select public.set_collection_cover('c6000000-0000-0000-0000-000000000001', 'a6000000-0000-0000-0000-000000000002')$$, 'the owner picks a cover');
select lives_ok($$select public.set_collection_cover('c6000000-0000-0000-0000-000000000001', 'a6000000-0000-0000-0000-000000000001')$$, 'the owner changes the cover to a private title');
select is((select array_agg(media_item_id)::text from public.collection_items where is_cover),
  '{a6000000-0000-0000-0000-000000000001}', 'a collection has exactly one cover');

update public.profiles set show_stats = true, show_activity = true where id = 'd0000000-0000-0000-0000-000000000000';
select is((public.get_profile_stats('d0000000-0000-0000-0000-000000000000') ->> 'hours')::int, 4, 'stats estimate hours from runtimes');

-- ---------------------------------------------------------------- Eli, accepted follower of public Dee
select pg_temp.as_user('e0000000-0000-0000-0000-000000000000');
select is(
  (select array_agg(media_item_id order by media_item_id)::text from public.get_shared_entries('d0000000-0000-0000-0000-000000000000')),
  '{a6000000-0000-0000-0000-000000000002,a6000000-0000-0000-0000-000000000003}',
  'followers see public and followers entries, never private ones');
select is(
  (select array_agg(library_entry_id)::text from public.profile_favorites where user_id = 'd0000000-0000-0000-0000-000000000000'),
  '{b6000000-0000-0000-0000-000000000002}', 'a private title in the Top 10 stays hidden');
select is(
  (select array_agg(name order by name)::text from public.custom_collections where user_id = 'd0000000-0000-0000-0000-000000000000'),
  '{"Friends shelf","Open shelf"}', 'private collections are hidden from followers');
select is(
  (select array_agg(media_item_id order by media_item_id)::text from public.collection_items where collection_id = 'c6000000-0000-0000-0000-000000000001'),
  '{a6000000-0000-0000-0000-000000000002,a6000000-0000-0000-0000-000000000004}',
  'a public collection never shows a title the owner keeps private');
-- Every column of everything readable, not just the ones the UI asks for.
select is(
  (select count(*)::int from (
     select to_jsonb(c)::text as row from public.custom_collections c where c.user_id = 'd0000000-0000-0000-0000-000000000000'
     union all select to_jsonb(i)::text from public.collection_items i
     union all select to_jsonb(f)::text from public.profile_favorites f
     union all select to_jsonb(l)::text from public.library_entries l
     union all select to_jsonb(e)::text from public.get_shared_entries('d0000000-0000-0000-0000-000000000000') e
   ) x where x.row like '%a6000000-0000-0000-0000-000000000001%' or x.row like '%b6000000-0000-0000-0000-000000000001%'),
  0, 'no column anywhere reveals a private title, cover included');
select public.set_collection_cover('c6000000-0000-0000-0000-000000000001', 'a6000000-0000-0000-0000-000000000002');
select is((select count(*)::int from public.collection_items where is_cover), 0, 'nobody can set someone else''s cover');
select is(public.get_profile_stats('d0000000-0000-0000-0000-000000000000'), '{"films": 2, "titles": 3}'::jsonb,
  'visitors get only the stats the owner picked');
select is((select count(*)::int from public.get_follow_list('d0000000-0000-0000-0000-000000000000', 'followers')), 1,
  'a public profile''s followers are listed');
select public.reorder_collections(array['c6000000-0000-0000-0000-000000000003','c6000000-0000-0000-0000-000000000001']::uuid[]);
select is((select position from public.custom_collections where id = 'c6000000-0000-0000-0000-000000000001'), 1,
  'nobody can reorder someone else''s collections');

-- ---------------------------------------------------------------- Fay, a stranger
select pg_temp.as_user('f0000000-0000-0000-0000-000000000000');
select is(
  (select array_agg(media_item_id)::text from public.get_shared_entries('d0000000-0000-0000-0000-000000000000')),
  '{a6000000-0000-0000-0000-000000000002}', 'strangers see only public entries of a public profile');
select is(
  (select array_agg(name)::text from public.custom_collections where user_id = 'd0000000-0000-0000-0000-000000000000'),
  '{"Open shelf"}', 'strangers see only public collections');

-- ---------------------------------------------------------------- Dee blocks Fay
select pg_temp.as_user('d0000000-0000-0000-0000-000000000000');
insert into public.user_blocks (blocker_id, blocked_id) values ('d0000000-0000-0000-0000-000000000000', 'f0000000-0000-0000-0000-000000000000');
select is((select username from public.get_my_blocks()), 'fay', 'the blocker sees who they blocked');

select pg_temp.as_user('f0000000-0000-0000-0000-000000000000');
select is((select count(*)::int from public.get_profile_card('dee')), 0, 'a blocked user cannot find the blocker''s profile');
select is((select count(*)::int from public.get_shared_entries('d0000000-0000-0000-0000-000000000000')), 0,
  'a blocked user sees none of the blocker''s entries');
insert into public.user_reports (reporter_id, reported_user_id, content_type, reason, status)
values ('f0000000-0000-0000-0000-000000000000', 'd0000000-0000-0000-0000-000000000000', 'profile', 'test', 'dismissed');

select pg_temp.as_user('d0000000-0000-0000-0000-000000000000');
select is((select count(*)::int from public.user_reports), 0, 'reported users cannot read reports about them');

select * from finish();
rollback;
