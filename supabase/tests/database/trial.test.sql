-- Trial accounts: walled off from everyone, removed after a day. Run with: npx supabase test db
-- Tia (T) is on a trial; Rae (R) has a real, public account; Old (O) is a trial from yesterday.
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

create function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

insert into auth.users (instance_id, id, aud, role, email, is_anonymous, created_at) values
  ('00000000-0000-0000-0000-000000000000', 'ee000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', null, true, now()),
  ('00000000-0000-0000-0000-000000000000', 'ee000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'rae@example.test', false, now() - interval '3 days'),
  ('00000000-0000-0000-0000-000000000000', 'ee000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', null, true, now() - interval '25 hours');
update public.profiles set username = 'raetest', display_name = 'Rae', is_set_up = true, profile_visibility = 'public'
  where id = 'ee000000-0000-4000-8000-000000000002';

insert into public.media_items (id, kind, title) values
  ('ef000000-0000-4000-8000-000000000001', 'movie', 'Shared Film');
insert into public.media_items (id, kind, title, is_manual, created_by) values
  ('ef000000-0000-4000-8000-000000000002', 'movie', 'Old Typed Film', true, 'ee000000-0000-4000-8000-000000000003');
insert into public.library_entries (id, user_id, media_item_id, status, visibility) values
  ('fe000000-0000-4000-8000-000000000001', 'ee000000-0000-4000-8000-000000000001', 'ef000000-0000-4000-8000-000000000001', 'completed', 'public'),
  ('fe000000-0000-4000-8000-000000000002', 'ee000000-0000-4000-8000-000000000002', 'ef000000-0000-4000-8000-000000000001', 'completed', 'public'),
  ('fe000000-0000-4000-8000-000000000003', 'ee000000-0000-4000-8000-000000000003', 'ef000000-0000-4000-8000-000000000002', 'completed', 'private');
insert into public.showcases (user_id, link_enabled) values ('ee000000-0000-4000-8000-000000000001', true);
insert into public.showcase_shelves (user_id, position, name) values ('ee000000-0000-4000-8000-000000000001', 1, 'Shelf');
insert into public.showcase_spines (user_id, shelf, position, library_entry_id, color, height, lettering)
  values ('ee000000-0000-4000-8000-000000000001', 1, 1, 'fe000000-0000-4000-8000-000000000001', '#223344', 80, 'title');
update public.profiles set profile_visibility = 'public' where id = 'ee000000-0000-4000-8000-000000000001';
select set_config('test.tia', (select username from public.profiles where id = 'ee000000-0000-4000-8000-000000000001'), true);

-- ---------------------------------------------------------------- a new trial
select is((select display_name from public.profiles where id = 'ee000000-0000-4000-8000-000000000001'), 'Guest',
  'a trial starts as Guest');
select ok(private.is_trial('ee000000-0000-4000-8000-000000000001'), 'and is known to be a trial');
select ok(not private.is_trial('ee000000-0000-4000-8000-000000000002'), 'a real account is not');
select ok(not private.is_trial('ee000000-0000-4000-8000-0000000000ff'), 'nor is someone who does not exist');

-- ---------------------------------------------------------------- the trial uses its own library
set local role authenticated;
select pg_temp.as_user('ee000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.library_entries), 1, 'a trial reads its own library');
select lives_ok(
  $$update public.library_entries set status = 'watching' where id = 'fe000000-0000-4000-8000-000000000001'$$,
  'and changes it');
select lives_ok(
  $$update public.library_entries set status = 'completed' where id = 'fe000000-0000-4000-8000-000000000001'$$,
  'and changes it back');
select isnt(public.get_showcase(current_setting('test.tia')), null, 'it sees its own showcase');
select lives_ok(
  $$update public.profiles set display_name = 'Tia', bio = 'just looking' where id = 'ee000000-0000-4000-8000-000000000001'$$,
  'and may rename itself');

-- ---------------------------------------------------------------- but never a name of its own
select throws_ok(
  $$update public.profiles set is_set_up = true where id = 'ee000000-0000-4000-8000-000000000001'$$,
  '42501', null, 'a trial cannot finish setting up');
select throws_ok(
  $$update public.profiles set username = 'tia.trial' where id = 'ee000000-0000-4000-8000-000000000001'$$,
  '42501', null, 'nor take a username');

-- ---------------------------------------------------------------- nothing reaches anyone
select throws_ok(
  $$insert into public.follows (follower_id, followed_id) values ('ee000000-0000-4000-8000-000000000001', 'ee000000-0000-4000-8000-000000000002')$$,
  '42501', null, 'a trial cannot follow anyone');
select throws_ok(
  $$insert into public.user_reports (reporter_id, reported_user_id, content_type, reason) values ('ee000000-0000-4000-8000-000000000001', 'ee000000-0000-4000-8000-000000000002', 'profile', 'spam')$$,
  '42501', null, 'nor report anyone');
reset role;
select ok(not private.has_image_room('ee000000-0000-4000-8000-000000000001'), 'nor upload images');
select ok(private.has_image_room('ee000000-0000-4000-8000-000000000002'), 'which a real account still can');
set local role authenticated;
select pg_temp.as_user('ee000000-0000-4000-8000-000000000001');

-- It may look at what any signed-in stranger could.
select is((select count(*)::int from public.find_profiles('raetest')), 1, 'a trial can find a public profile');
select is((select count(*)::int from public.get_shared_entries('ee000000-0000-4000-8000-000000000002')), 1,
  'and see its public titles');

-- ---------------------------------------------------------------- nobody sees a trial
select pg_temp.as_user('ee000000-0000-4000-8000-000000000002');
select is((select count(*)::int from public.find_profiles('viewer')), 0, 'nobody finds a trial');
select is((select count(*)::int from public.get_profile_card(current_setting('test.tia'))), 0, 'or opens its page');
select is((select count(*)::int from public.profiles where id = 'ee000000-0000-4000-8000-000000000001'), 0,
  'or reads its profile, though it is set to public');
select is((select count(*)::int from public.get_shared_entries('ee000000-0000-4000-8000-000000000001')), 0,
  'or its Public titles');
select is(public.get_showcase(current_setting('test.tia')), null, 'or its showcase');
select throws_ok(
  $$insert into public.follows (follower_id, followed_id) values ('ee000000-0000-4000-8000-000000000002', 'ee000000-0000-4000-8000-000000000001')$$,
  '42501', null, 'and nobody can follow one');

reset role;

set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select is(public.get_showcase(current_setting('test.tia')), null, 'its showcase link opens for nobody signed out');
reset role;

-- ---------------------------------------------------------------- the admin inbox
select set_config('test.accounts', (select count(*)::text from public.profiles p
  join auth.users u on u.id = p.id where not u.is_anonymous), true);
insert into private.admins values ('ee000000-0000-4000-8000-000000000002');
set local role authenticated;
select pg_temp.as_user('ee000000-0000-4000-8000-000000000002');
select is((public.get_admin_inbox() ->> 'people')::int, current_setting('test.accounts')::int,
  'the inbox counts people with accounts, not trials');
reset role;

-- ---------------------------------------------------------------- after a day
select is((select schedule from cron.job where jobname = 'remove-old-trials'), '17 * * * *', 'trials are swept every hour');
select is(private.remove_old_trials(), 1, 'a day-old trial is removed');
select is((select count(*)::int from auth.users where id = 'ee000000-0000-4000-8000-000000000003'), 0, 'its sign-in is gone');
select is((select count(*)::int from public.library_entries where user_id = 'ee000000-0000-4000-8000-000000000003'), 0,
  'with its library');
select is((select count(*)::int from public.media_items where id = 'ef000000-0000-4000-8000-000000000002'), 0,
  'and the titles it typed by hand');
select is((select count(*)::int from auth.users where id in ('ee000000-0000-4000-8000-000000000001', 'ee000000-0000-4000-8000-000000000002')), 2,
  'a fresh trial and an old real account stay');
select is(private.remove_old_trials(), 0, 'and a second sweep finds nothing');

select * from finish();
rollback;
