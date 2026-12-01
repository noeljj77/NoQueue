-- RLS and integrity tests. Run with: npx supabase test db
-- Three users: Alice (A), Bob (B, the owner under test) and Cara (C).
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

-- Rows affected by a statement, run with the caller's privileges (so RLS applies).
create function public._test_row_count(statement text) returns integer
language plpgsql as $fn$
declare affected integer;
begin
  execute statement;
  get diagnostics affected = row_count;
  return affected;
end;
$fn$;

-- ---------------------------------------------------------------- setup (as postgres)
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data)
values
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'authenticated', 'authenticated', 'alice@example.test', '{"full_name":"Alice"}'),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222', 'authenticated', 'authenticated', 'bob@example.test', '{"full_name":"Bob"}'),
  ('00000000-0000-0000-0000-000000000000', '33333333-3333-3333-3333-333333333333', 'authenticated', 'authenticated', 'cara@example.test', '{}');

select is((select count(*)::int from public.profiles where id in ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','33333333-3333-3333-3333-333333333333')), 3, 'signup trigger creates a profile per user');
select is((select count(*)::int from public.user_preferences where user_id in ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','33333333-3333-3333-3333-333333333333')), 3, 'signup trigger creates preferences per user');
select matches((select username from public.profiles where id = '11111111-1111-1111-1111-111111111111'), '^viewer[0-9a-f]{10}$', 'a new username gives nothing away');
select is((select profile_visibility::text from public.profiles where id = '22222222-2222-2222-2222-222222222222'), 'private', 'profiles are private by default');

insert into public.media_items (id, kind, category, title) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'movie', 'general', 'Private Title'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'movie', 'general', 'Public Title'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'series', 'anime', 'Followers Title');

insert into public.library_entries (id, user_id, media_item_id, status, visibility) values
  ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000001', 'completed', 'private'),
  ('bbbbbbbb-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000002', 'completed', 'public'),
  ('bbbbbbbb-0000-0000-0000-000000000003', '22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000003', 'watching', 'followers');

insert into public.custom_collections (id, user_id, name, visibility) values
  ('cccccccc-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Bob shares this', 'public');
insert into public.collection_items (collection_id, media_item_id) values
  ('cccccccc-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('cccccccc-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000002');

insert into public.watch_events (user_id, library_entry_id, event_type, watched_at) values
  ('22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-000000000002', 'movie_watch', now());

-- ---------------------------------------------------------------- Alice, before following
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select is((select count(*)::int from public.profiles where id = '11111111-1111-1111-1111-111111111111'), 1, 'a user reads their own profile');
select is((select count(*)::int from public.profiles where id = '22222222-2222-2222-2222-222222222222'), 0, 'a private profile is hidden from non-followers');
select is((select count(*)::int from public.get_shared_entries('22222222-2222-2222-2222-222222222222')), 0, 'no entries of a private profile are visible to non-followers');
select throws_ok(
  $$insert into public.library_entries (user_id, media_item_id) values ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000002')$$,
  '42501', null, 'a user cannot create entries for someone else');
select is(
  public._test_row_count($$update public.library_entries set rating = 1 where user_id = '22222222-2222-2222-2222-222222222222'$$),
  0, 'a user cannot update someone else''s entries');
select throws_ok($$select * from public.catalog_cache$$, '42501', null, 'catalog_cache is not readable by users');
select throws_ok(
  $$insert into public.media_items (kind, title) values ('movie', 'Injected')$$,
  '42501', null, 'users cannot write catalogue rows directly');

insert into public.follows (follower_id, followed_id, status)
values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'accepted');
select is(
  (select status::text from public.follows where follower_id = '11111111-1111-1111-1111-111111111111'),
  'pending', 'following a private profile always creates a pending request');
select is(
  public._test_row_count($$update public.follows set status = 'accepted' where follower_id = '11111111-1111-1111-1111-111111111111'$$),
  0, 'a requester cannot accept their own follow request');
select throws_ok(
  $$insert into public.follows (follower_id, followed_id) values ('11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111')$$,
  '23514', null, 'self-follow is rejected');

-- ---------------------------------------------------------------- Bob accepts
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select is(
  public._test_row_count($$update public.follows set status = 'accepted' where follower_id = '11111111-1111-1111-1111-111111111111'$$),
  1, 'the followed user can accept a request');
select throws_ok(
  $$insert into public.library_entries (user_id, media_item_id) values ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000002')$$,
  '23505', null, 'one library entry per user per title');
select throws_ok(
  $$update public.library_entries set rating = 0 where id = 'bbbbbbbb-0000-0000-0000-000000000002'$$,
  '23514', null, 'a rating of 0 is rejected (blank means unrated)');
select throws_ok(
  $$insert into public.profile_favorites (user_id, library_entry_id, position) values ('22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-000000000002', 11)$$,
  '23514', null, 'favourites are limited to positions 1–10');
select throws_ok(
  $$insert into public.watch_events (user_id, library_entry_id, event_type) values ('22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-000000000003', 'episode_watch')$$,
  '23514', null, 'an episode watch needs an episode number');

-- ---------------------------------------------------------------- Alice, accepted follower
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select is((select count(*)::int from public.profiles where id = '22222222-2222-2222-2222-222222222222'), 1, 'an accepted follower sees a private profile');
select is((select count(*)::int from public.get_shared_entries('22222222-2222-2222-2222-222222222222')), 2, 'a follower sees public and followers-only entries');
select is((select count(*)::int from public.get_shared_entries('22222222-2222-2222-2222-222222222222') where id = 'bbbbbbbb-0000-0000-0000-000000000001'), 0, 'a follower never sees a private entry');
select is(
  (select count(*)::int from public.collection_items where collection_id = 'cccccccc-0000-0000-0000-000000000001'),
  1, 'a shared collection hides titles whose library entry is private');
select is((select count(*)::int from public.watch_events), 0, 'watch events are owner-only');

-- ---------------------------------------------------------------- Bob goes public; Cara arrives
reset role;
update public.profiles set profile_visibility = 'public' where id = '22222222-2222-2222-2222-222222222222';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);

select is((select count(*)::int from public.get_shared_entries('22222222-2222-2222-2222-222222222222')), 1, 'a public profile shows only public entries to non-followers');
insert into public.follows (follower_id, followed_id) values ('33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222');
select is(
  (select status::text from public.follows where follower_id = '33333333-3333-3333-3333-333333333333'),
  'accepted', 'following a public profile is accepted automatically');

-- ---------------------------------------------------------------- Bob blocks Cara
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
insert into public.user_blocks (blocker_id, blocked_id) values ('22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333');

select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select is((select count(*)::int from public.profiles where id = '22222222-2222-2222-2222-222222222222'), 0, 'a blocked user cannot see the blocker''s profile');
select is((select count(*)::int from public.follows where follower_id = '33333333-3333-3333-3333-333333333333'), 0, 'blocking removes the follow');
select throws_ok(
  $$insert into public.follows (follower_id, followed_id) values ('33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222')$$,
  '42501', null, 'a blocked user cannot follow the blocker');
select is((select count(*)::int from public.find_profiles('bob')), 0, 'a blocked user cannot find the blocker');
select is((select count(*)::int from public.user_blocks), 0, 'the blocked user cannot see who blocked them');

-- ---------------------------------------------------------------- anonymous
reset role;
set local role anon;
select throws_ok($$select * from public.profiles$$, '42501', null, 'anonymous visitors cannot read profiles');

select * from finish();
rollback;
