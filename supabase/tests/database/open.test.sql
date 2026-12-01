-- Open to anyone: names, limits, account data, reports. Run with: npx supabase test db
-- Amy (A) is new; Ben (B) has chosen a name; Cat (C) runs the site.
begin;
create extension if not exists pgtap with schema extensions;
select plan(36);

create function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000000', 'aa000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'amy.realname@example.test', '{"full_name":"Amy Realname","avatar_url":"https://photos.example/amy.jpg"}'),
  ('00000000-0000-0000-0000-000000000000', 'aa000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'ben@example.test', '{}'),
  ('00000000-0000-0000-0000-000000000000', 'aa000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'cat@example.test', '{}');
update public.profiles set username = 'bentest', is_set_up = true, profile_visibility = 'public' where id = 'aa000000-0000-4000-8000-000000000002';
update public.profiles set username = 'cattest', is_set_up = true where id = 'aa000000-0000-4000-8000-000000000003';

-- ---------------------------------------------------------------- names
select is(
  (select count(*)::int from public.profiles p where p.id = 'aa000000-0000-4000-8000-000000000001'
     and to_jsonb(p)::text ~* 'amy|realname|photos'),
  0, 'nothing from the email address or Google is stored on a new profile');
select matches(
  (select username from public.profiles where id = 'aa000000-0000-4000-8000-000000000001'),
  '^viewer[0-9a-f]{10}$', 'a new account has a neutral username');
select ok(
  not (select is_set_up from public.profiles where id = 'aa000000-0000-4000-8000-000000000001'),
  'and has yet to choose its own');

set local role authenticated;
select pg_temp.as_user('aa000000-0000-4000-8000-000000000002');
select is((select count(*)::int from public.find_profiles('viewer') f where f.id = 'aa000000-0000-4000-8000-000000000001'), 0, 'someone who has not chosen a name cannot be found');
select is((select count(*)::int from public.get_profile_card((select 'viewer' || repeat('0', 10)))), 0, 'nor can a page be guessed');
reset role;
select set_config('test.amy', (select username from public.profiles where id = 'aa000000-0000-4000-8000-000000000001'), true);
set local role authenticated;
select is((select count(*)::int from public.get_profile_card(current_setting('test.amy'))), 0, 'nor opened by its exact address');

select pg_temp.as_user('aa000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.get_profile_card(current_setting('test.amy'))), 1, 'they can open their own');
select ok(public.username_available('amy.new'), 'a free username is available');
select ok(public.username_available('  AMY.New '), 'whatever the case and spaces around it');
select ok(not public.username_available('bentest'), 'a taken one is not');
select ok(not public.username_available('BenTest'), 'in any case');
select ok(not public.username_available('ab'), 'too short is not');
select ok(not public.username_available('a b c'), 'nor one with spaces');
select ok(not public.username_available('noqueue'), 'nor a reserved one');
select ok(public.username_available(current_setting('test.amy')), 'their own counts as available');
select throws_ok(
  $$update public.profiles set username = 'bentest' where id = 'aa000000-0000-4000-8000-000000000001'$$,
  '23505', null, 'and the database refuses a taken one whatever the page thought');
select lives_ok(
  $$update public.profiles set username = 'amy.new', display_name = 'Amy', is_set_up = true where id = 'aa000000-0000-4000-8000-000000000001'$$,
  'choosing a name works');
select lives_ok(
  $$update public.profiles set username = 'amy.newer' where id = 'aa000000-0000-4000-8000-000000000001'$$,
  'and so does changing it again');
select ok(public.username_available('amy.new'), 'the old one is free again');

select pg_temp.as_user('aa000000-0000-4000-8000-000000000002');
select is((select array_agg(username) from public.find_profiles('amy')), array['amy.newer'], 'now they can be found');

-- ---------------------------------------------------------------- limits
reset role;
select is(
  (select array_agg(public.take_catalog_quota('aa000000-0000-4000-8000-000000000002', 'search', 2, 100)) from generate_series(1, 3)),
  array[true, true, false], 'a per-minute limit counts and stops');
select ok(
  public.take_catalog_quota('aa000000-0000-4000-8000-000000000003', 'search', 2, 100),
  'one person’s use does not touch another’s');
update public.usage_counters set window_start = window_start - interval '1 hour' where bucket = 'search:minute';
select ok(
  public.take_catalog_quota('aa000000-0000-4000-8000-000000000002', 'search', 2, 100),
  'and it starts again in the next window');
insert into public.usage_counters (user_id, bucket, window_start, used)
values ('aa000000-0000-4000-8000-000000000002', 'follow', to_timestamp(floor(extract(epoch from now()) / 86400) * 86400), 100);

set local role authenticated;
select throws_ok(
  $$insert into public.follows (follower_id, followed_id) values ('aa000000-0000-4000-8000-000000000002', 'aa000000-0000-4000-8000-000000000001')$$,
  '54000', null, 'following a hundred people in a day is the most');
select throws_ok($$select * from public.usage_counters$$, '42501', null, 'the counters are nobody’s to read');
select throws_ok(
  $$select public.take_catalog_quota('aa000000-0000-4000-8000-000000000001', 'search', 1, 1)$$,
  '42501', null, 'or to use up for someone else');
select throws_ok(
  $$select public.purge_manual_titles('aa000000-0000-4000-8000-000000000001')$$,
  '42501', null, 'nobody can delete another’s titles');

reset role;
insert into public.media_items (id, kind, title, is_manual, created_by) values
  ('ab000000-0000-4000-8000-000000000001', 'movie', 'Typed, only hers', true, 'aa000000-0000-4000-8000-000000000001'),
  ('ab000000-0000-4000-8000-000000000002', 'movie', 'Typed, shared', true, 'aa000000-0000-4000-8000-000000000001'),
  ('ab000000-0000-4000-8000-000000000003', 'movie', 'Catalogue', false, 'aa000000-0000-4000-8000-000000000001');
insert into public.library_entries (user_id, media_item_id) values
  ('aa000000-0000-4000-8000-000000000001', 'ab000000-0000-4000-8000-000000000001'),
  ('aa000000-0000-4000-8000-000000000001', 'ab000000-0000-4000-8000-000000000002'),
  ('aa000000-0000-4000-8000-000000000002', 'ab000000-0000-4000-8000-000000000002');
select public.purge_manual_titles('aa000000-0000-4000-8000-000000000001');
select is(
  (select array_agg(title order by title) from public.media_items where id::text like 'ab000000%'),
  array['Catalogue', 'Typed, shared'], 'titles typed by hand go, unless someone else has them');
select is(
  (select count(*)::int from public.library_entries where user_id = 'aa000000-0000-4000-8000-000000000002'),
  1, 'nobody else’s library changes');
select lives_ok($$delete from auth.users where id = 'aa000000-0000-4000-8000-000000000001'$$, 'and the account can go');
set local role authenticated;
select pg_temp.as_user('aa000000-0000-4000-8000-000000000002');

-- ---------------------------------------------------------------- reports and errors
select public.report_error('It broke', '/library', '1.0.0') from generate_series(1, 25);
select throws_ok($$select * from public.client_errors$$, '42501', null, 'errors are not readable through the API');
select ok(not public.is_admin(), 'most people do not run the site');
select throws_ok($$select public.get_admin_inbox()$$, '42501', null, 'and cannot read what is reported');
select throws_ok(
  $$select public.set_report_status('aa000000-0000-4000-8000-000000000009', 'dismissed')$$,
  '42501', null, 'or close it');

reset role;
insert into private.admins values ('aa000000-0000-4000-8000-000000000003');
set local role authenticated;
select pg_temp.as_user('aa000000-0000-4000-8000-000000000003');
select is(
  (select e -> 'times' from jsonb_array_elements(public.get_admin_inbox() -> 'errors') e where e ->> 'message' = 'It broke'),
  '20'::jsonb, 'an error is grouped, and one person can send twenty a day');
select throws_ok($$select * from private.admins$$, '42501', null, 'who runs the site is not readable');

select * from finish();
rollback;
