-- What the API answers, beyond what the app shows. Run with: npx supabase test db
-- Ivy (I) owns everything; Jo (J) is a stranger; Kit (K) is blocked by Ivy.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000000', '81000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ivy@example.test', '{}'),
  ('00000000-0000-0000-0000-000000000000', '82000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'jojo@example.test', '{}'),
  ('00000000-0000-0000-0000-000000000000', '83000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'kit@example.test', '{}');

-- As if each had chosen a name: the part of their address before the @.
update public.profiles p set username = case when char_length(split_part(u.email, '@', 1)) < 3 then split_part(u.email, '@', 1) || 'xx' else split_part(u.email, '@', 1) end,
  display_name = coalesce(u.raw_user_meta_data ->> 'full_name', p.display_name), is_set_up = true
from auth.users u where u.id = p.id and u.email like '%@example.test' and not p.is_set_up and p.username like 'viewer%';
update public.profiles set profile_visibility = 'public' where id = '81000000-0000-0000-0000-000000000000';
insert into public.media_items (id, kind, title, is_manual, created_by) values
  ('84000000-0000-0000-0000-000000000001', 'movie', 'Catalogue Secret', false, '81000000-0000-0000-0000-000000000000'),
  ('84000000-0000-0000-0000-000000000002', 'movie', 'Manual Secret', true, '81000000-0000-0000-0000-000000000000'),
  ('84000000-0000-0000-0000-000000000003', 'movie', 'Manual Shared', true, '81000000-0000-0000-0000-000000000000'),
  ('84000000-0000-0000-0000-000000000004', 'movie', 'Manual In Collection', true, '81000000-0000-0000-0000-000000000000'),
  ('84000000-0000-0000-0000-000000000005', 'movie', 'Manual Private In Collection', true, '81000000-0000-0000-0000-000000000000');
insert into public.library_entries (id, user_id, media_item_id, visibility, rating, review) values
  ('85000000-0000-0000-0000-000000000001', '81000000-0000-0000-0000-000000000000', '84000000-0000-0000-0000-000000000001', 'private', 2, 'secret note'),
  ('85000000-0000-0000-0000-000000000002', '81000000-0000-0000-0000-000000000000', '84000000-0000-0000-0000-000000000002', 'private', null, null),
  ('85000000-0000-0000-0000-000000000003', '81000000-0000-0000-0000-000000000000', '84000000-0000-0000-0000-000000000003', 'public', 3, 'my own words'),
  ('85000000-0000-0000-0000-000000000005', '81000000-0000-0000-0000-000000000000', '84000000-0000-0000-0000-000000000005', 'private', null, null);
insert into public.custom_collections (id, user_id, name, visibility) values
  ('86000000-0000-0000-0000-000000000001', '81000000-0000-0000-0000-000000000000', 'Shelf', 'public');
insert into public.collection_items (collection_id, media_item_id) values
  ('86000000-0000-0000-0000-000000000001', '84000000-0000-0000-0000-000000000004'),
  ('86000000-0000-0000-0000-000000000001', '84000000-0000-0000-0000-000000000005');
insert into public.profile_favorites (user_id, library_entry_id, position) values
  ('81000000-0000-0000-0000-000000000000', '85000000-0000-0000-0000-000000000003', 1),
  ('81000000-0000-0000-0000-000000000000', '85000000-0000-0000-0000-000000000001', 2);
insert into public.user_blocks values ('81000000-0000-0000-0000-000000000000', '83000000-0000-0000-0000-000000000000');

-- ---------------------------------------------------------------- the API surface itself
-- The API exposes the public schema. A new SECURITY DEFINER function there that
-- takes a viewer is how the old leaks happened: adding one must fail this test.
select is(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.prosecdef
     and has_function_privilege('authenticated', p.oid, 'execute')),
  array['find_profiles', 'get_admin_inbox', 'get_follow_list', 'get_my_blocks', 'get_my_follow_requests',
    'get_profile_card', 'get_profile_stats', 'get_shared_entries', 'get_showcase', 'is_admin', 'report_error',
    'set_report_status', 'username_available'],
  'only the reviewed elevated functions are callable');
select is(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p
   where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
     and has_function_privilege('anon', p.oid, 'execute')),
  array['awake', 'get_showcase'], 'signed-out visitors can call two reviewed functions and nothing else');
select is(
  (select count(*)::int from pg_proc p where p.pronamespace = 'public'::regnamespace
     and p.prorettype = 'trigger'::regtype and has_function_privilege('authenticated', p.oid, 'execute')),
  0, 'trigger functions are not callable');
select is(
  (select count(*)::int from pg_proc p where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
     and p.prosrc ~ 'public\.(is_blocked_between|is_accepted_follower|can_view_profile|can_view_record|is_title_hidden_from)\('),
  0, 'no function still refers to a moved helper');
select is(
  (select count(*)::int from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity),
  0, 'every table has row level security');
select is(
  (select count(*)::int from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'v', 'm')
     and (has_table_privilege('anon', oid, 'select') or has_any_column_privilege('anon', oid, 'select'))),
  0, 'signed-out visitors can read no table');
select is(to_regprocedure('public.is_title_hidden_from(uuid,uuid,uuid)')::text, null, 'the private-title oracle is gone from the API');

-- ---------------------------------------------------------------- Jo, a stranger
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"82000000-0000-0000-0000-000000000000","role":"authenticated"}', true);

select is((select count(*)::int from public.library_entries), 0, 'ratings and notes of shared entries are unreadable');
select is(
  (select array_agg(title) from public.get_shared_entries('81000000-0000-0000-0000-000000000000')),
  array['Manual Shared'], 'the shared entry itself still shows');
select is(
  (select count(*)::int from public.get_shared_entries('81000000-0000-0000-0000-000000000000') e
   where to_jsonb(e)::text ~ 'my own words|rating|review|started|completed_at|updated_at|[0-9]{4}-[0-9]{2}-[0-9]{2}T'),
  0, 'no rating, note or date comes with it');
select is(
  (select array_agg(library_entry_id::text) from public.profile_favorites),
  array['85000000-0000-0000-0000-000000000003'], 'the Top 10 shows the shared title only');
select throws_ok($$select created_by from public.media_items$$, '42501', null, 'who added a title is unreadable');
select throws_ok(
  $$select id from public.media_items where created_by = '81000000-0000-0000-0000-000000000000'$$,
  '42501', null, 'titles cannot be filtered by who added them');
select is(
  (select array_agg(title order by title) from public.media_items where id::text like '84000000%'),
  array['Catalogue Secret', 'Manual In Collection', 'Manual Shared'],
  'hand-added titles show only where they were shared');
select throws_ok(
  $$update public.library_entries set rating = 1 where false; insert into public.library_entries (user_id, media_item_id) values ('81000000-0000-0000-0000-000000000000', '84000000-0000-0000-0000-000000000003')$$,
  '42501', null, 'nobody writes into another library');
select is((select count(*)::int from public.find_profiles('%%')), 0, 'wildcards do not list everyone');
select is((select count(*)::int from public.find_profiles('__')), 0, 'nor do single-character wildcards');
select is((select array_agg(username) from public.find_profiles('iv')), array['ivy'], 'a real prefix still finds people');

-- ---------------------------------------------------------------- Kit, blocked
select set_config('request.jwt.claims', '{"sub":"83000000-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((select count(*)::int from public.get_shared_entries('81000000-0000-0000-0000-000000000000')), 0, 'a blocked user gets no entries');
select is((select count(*)::int from public.find_profiles('ivy')), 0, 'a blocked user cannot find the blocker');
select is(
  (select array_agg(title) from public.media_items where id::text like '84000000%'),
  array['Catalogue Secret'], 'a blocked user sees none of the hand-added titles');

-- ---------------------------------------------------------------- Ivy, the owner, loses nothing
select set_config('request.jwt.claims', '{"sub":"81000000-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((select count(*)::int from public.library_entries where rating is not null and review is not null), 2, 'the owner reads their ratings and notes');
select is((select count(*)::int from public.get_shared_entries('81000000-0000-0000-0000-000000000000')), 4, 'the owner previews all their entries');
select is((select count(*)::int from public.media_items where id::text like '84000000%'), 5, 'the owner sees every title they added');

select * from finish();
rollback;
