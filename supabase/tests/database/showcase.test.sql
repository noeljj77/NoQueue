-- The showcase: who may see which titles, signed in or not. Run with: npx supabase test db
-- Ora (O) owns it; Fin (F) follows her; Sam (S) is a stranger; Bo (B) is blocked.
begin;
create extension if not exists pgtap with schema extensions;
select plan(41);

create function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
/* The titles a caller gets, in order, or null when there's no showcase for them. */
create function pg_temp.titles(who text default 'oratest') returns text[] language sql as $$
  select case when public.get_showcase(who) is null then null else coalesce((
    select array_agg(b ->> 'title')
    from jsonb_array_elements(public.get_showcase(who) -> 'shelves') s, jsonb_array_elements(s -> 'spines') b
  ), '{}') end;
$$;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000000', 'bb000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'orashow@example.test', '{}'),
  ('00000000-0000-0000-0000-000000000000', 'bb000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'finshow@example.test', '{}'),
  ('00000000-0000-0000-0000-000000000000', 'bb000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'samshow@example.test', '{}'),
  ('00000000-0000-0000-0000-000000000000', 'bb000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'boshow@example.test', '{}');
update public.profiles set username = 'oratest', display_name = 'Ora', is_set_up = true, profile_visibility = 'private', bio = 'secret bio'
  where id = 'bb000000-0000-4000-8000-000000000001';
update public.profiles set is_set_up = true where id::text like 'bb000000%';
insert into public.follows (follower_id, followed_id, status)
  values ('bb000000-0000-4000-8000-000000000002', 'bb000000-0000-4000-8000-000000000001', 'pending');
update public.follows set status = 'accepted' where followed_id = 'bb000000-0000-4000-8000-000000000001';
insert into public.user_blocks values ('bb000000-0000-4000-8000-000000000001', 'bb000000-0000-4000-8000-000000000004');

insert into public.media_items (id, kind, title) values
  ('cc000000-0000-4000-8000-000000000001', 'movie', 'Public One'),
  ('cc000000-0000-4000-8000-000000000002', 'movie', 'Followers One'),
  ('cc000000-0000-4000-8000-000000000003', 'movie', 'Private One'),
  ('cc000000-0000-4000-8000-000000000004', 'movie', 'Public Two'),
  ('cc000000-0000-4000-8000-000000000005', 'movie', 'Not Hers');
insert into public.media_sources (media_item_id, provider, provider_item_id, provider_media_type)
  values ('cc000000-0000-4000-8000-000000000001', 'tmdb', 'showcase-test-1', 'movie');
insert into public.library_entries (id, user_id, media_item_id, status, visibility, rating, review) values
  ('dd000000-0000-4000-8000-000000000001', 'bb000000-0000-4000-8000-000000000001', 'cc000000-0000-4000-8000-000000000001', 'completed', 'public', 9, 'my secret note'),
  ('dd000000-0000-4000-8000-000000000002', 'bb000000-0000-4000-8000-000000000001', 'cc000000-0000-4000-8000-000000000002', 'completed', 'followers', 8, null),
  ('dd000000-0000-4000-8000-000000000003', 'bb000000-0000-4000-8000-000000000001', 'cc000000-0000-4000-8000-000000000003', 'completed', 'private', 1, null),
  ('dd000000-0000-4000-8000-000000000004', 'bb000000-0000-4000-8000-000000000001', 'cc000000-0000-4000-8000-000000000004', 'completed', 'public', null, null),
  ('dd000000-0000-4000-8000-000000000005', 'bb000000-0000-4000-8000-000000000003', 'cc000000-0000-4000-8000-000000000005', 'completed', 'public', null, null);

-- ---------------------------------------------------------------- saving
set local role authenticated;
select pg_temp.as_user('bb000000-0000-4000-8000-000000000001');
select is(public.get_showcase('oratest'), null, 'no showcase yet');
select lives_ok($$select public.save_showcase('[
  {"name": "First", "spines": [
    {"entry": "dd000000-0000-4000-8000-000000000003", "color": "#112233", "height": 80, "lettering": "both"},
    {"entry": "dd000000-0000-4000-8000-000000000001", "color": "#445566", "height": 90, "lettering": "title", "face_out": true}]},
  {"name": "Second", "spines": [
    {"entry": "dd000000-0000-4000-8000-000000000002", "color": "#778899", "height": 70, "lettering": "original"},
    {"entry": "dd000000-0000-4000-8000-000000000004", "color": "#aabbcc", "height": 98, "lettering": "both"}]},
  {"name": "Empty", "spines": []}]')$$, 'the owner saves an arrangement');
select is(pg_temp.titles(), array['Private One', 'Public One', 'Followers One', 'Public Two'], 'and gets it back in order');
select is((select jsonb_array_length(public.get_showcase('oratest') -> 'shelves')), 3, 'with their empty shelf');
select is(public.get_showcase('oratest') -> 'shelves' -> 0 -> 'spines' -> 1 ->> 'face_out', 'true', 'and its styling');
select is(public.get_showcase('oratest') ->> 'link_enabled', 'false', 'the link starts off');

select throws_ok($$select public.save_showcase('[]')$$, '22023', null, 'at least one shelf');
select throws_ok($$select public.save_showcase('[{"name":"1"},{"name":"2"},{"name":"3"},{"name":"4"},{"name":"5"}]')$$, '22023', null, 'at most four');
select throws_ok($$select public.save_showcase('{"name":"x"}')$$, '22023', null, 'and they come as a list');
select throws_ok($$select public.save_showcase('[{"name":""}]')$$, '23514', null, 'a shelf has a name');
select throws_ok($$select public.save_showcase(jsonb_build_array(jsonb_build_object('name', repeat('x', 41))))$$, '23514', null, 'of 40 letters at most');
select throws_ok($$select public.save_showcase('[{"name":"x","spines":[{"entry":"dd000000-0000-4000-8000-000000000001","color":"red;}","height":80,"lettering":"both"}]}]')$$, '23514', null, 'a colour is only ever a colour');
select throws_ok($$select public.save_showcase('[{"name":"x","spines":[{"entry":"dd000000-0000-4000-8000-000000000001","color":"#112233","height":500,"lettering":"both"}]}]')$$, '23514', null, 'a height is a sensible height');
select throws_ok($$select public.save_showcase('[{"name":"x","spines":[{"entry":"dd000000-0000-4000-8000-000000000005","color":"#112233","height":80,"lettering":"both"}]}]')$$, '23503', null, 'nobody can shelve another’s entry');
select throws_ok($$select public.save_showcase('[{"name":"x","spines":[{"entry":"dd000000-0000-4000-8000-000000000001","color":"#112233","height":80,"lettering":"both"},{"entry":"dd000000-0000-4000-8000-000000000001","color":"#112233","height":80,"lettering":"both"}]}]')$$, '23505', null, 'a title stands once');
select is(pg_temp.titles(), array['Private One', 'Public One', 'Followers One', 'Public Two'], 'a refused save changes nothing');

-- ---------------------------------------------------------------- link off, private profile
select pg_temp.as_user('bb000000-0000-4000-8000-000000000003');
select is(pg_temp.titles(), null, 'a stranger gets nothing from a private profile');
select is((select count(*)::int from public.showcases) + (select count(*)::int from public.showcase_shelves) + (select count(*)::int from public.showcase_spines), 0, 'and can read none of the tables');
update public.showcases set link_enabled = true;
select pg_temp.as_user('bb000000-0000-4000-8000-000000000001');
select is(public.get_showcase('oratest') ->> 'link_enabled', 'false', 'or turn someone’s link on');
select pg_temp.as_user('bb000000-0000-4000-8000-000000000003');
select throws_ok($$insert into public.showcase_shelves values ('bb000000-0000-4000-8000-000000000001', 4, 'Graffiti')$$, '42501', null, 'or add to their shelves');
select pg_temp.as_user('bb000000-0000-4000-8000-000000000002');
select is(pg_temp.titles(), array['Public One', 'Followers One', 'Public Two'], 'a follower gets what they may see');
select is((select array_agg(s ->> 'name') from jsonb_array_elements(public.get_showcase('oratest') -> 'shelves') s), array['First', 'Second'], 'without the empty shelf');
select ok(public.get_showcase('oratest')::text !~ 'Private One|secret|rating|review|entry|visibility|link_enabled|completed|[0-9]{4}-[0-9]{2}-[0-9]{2}', 'and no note, rating, date, id or setting');
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(pg_temp.titles(), null, 'signed out, with the link off: nothing');

-- ---------------------------------------------------------------- link on
set local role authenticated;
select pg_temp.as_user('bb000000-0000-4000-8000-000000000001');
update public.showcases set link_enabled = true;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(pg_temp.titles(), array['Public One', 'Public Two'], 'signed out, with the link on: Public titles only');
select is(pg_temp.titles('  ORATEST '), array['Public One', 'Public Two'], 'whatever the case of the address');
select ok(public.get_showcase('oratest')::text !~ 'Private One|Followers One|secret|rating|review|entry|visibility|link_enabled|completed|bb000000|dd000000|[0-9]{4}-[0-9]{2}-[0-9]{2}', 'and nothing else about them or their library');
select is(public.get_showcase('oratest') -> 'shelves' -> 0 -> 'spines' -> 0 ->> 'key', 'tmdb-movie-showcase-test-1', 'with the catalogue key of the title');
select throws_ok($$select * from public.showcase_spines$$, '42501', null, 'the tables stay closed');
select throws_ok($$select * from public.profiles$$, '42501', null, 'and so do the rest');
select throws_ok($$select public.save_showcase('[{"name":"x"}]')$$, '42501', null, 'nothing can be saved signed out');
set local role authenticated;
select pg_temp.as_user('bb000000-0000-4000-8000-000000000003');
select is(pg_temp.titles(), array['Public One', 'Public Two'], 'a stranger who signs in sees the same');
select pg_temp.as_user('bb000000-0000-4000-8000-000000000004');
select is(pg_temp.titles(), null, 'a blocked person, signed in, gets nothing');

-- ---------------------------------------------------------------- things change
select pg_temp.as_user('bb000000-0000-4000-8000-000000000001');
update public.library_entries set visibility = 'private' where id = 'dd000000-0000-4000-8000-000000000001';
update public.library_entries set status = 'watching' where id = 'dd000000-0000-4000-8000-000000000004';
select is(pg_temp.titles(), array['Private One', 'Public One', 'Followers One', 'Public Two'], 'the owner keeps their arrangement');
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(pg_temp.titles(), null, 'a title made private, or no longer finished, stops showing at once');
set local role authenticated;
select pg_temp.as_user('bb000000-0000-4000-8000-000000000001');
delete from public.library_entries where id = 'dd000000-0000-4000-8000-000000000002';
update public.library_entries set visibility = 'public' where id = 'dd000000-0000-4000-8000-000000000001';
select is(pg_temp.titles(), array['Private One', 'Public One', 'Public Two'], 'removing a title from the library takes its spine');
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(pg_temp.titles(), array['Public One'], 'making one Public shows it');
select is(pg_temp.titles('oratest%'), null, 'the address is exact');
set local role authenticated;
select pg_temp.as_user('bb000000-0000-4000-8000-000000000001');
update public.profiles set username = 'oranew' where id = 'bb000000-0000-4000-8000-000000000001';
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(pg_temp.titles('oratest'), null, 'the old address stops after a new username');
select is(pg_temp.titles('oranew'), array['Public One'], 'and the new one works');
reset role;
update public.profiles set is_set_up = false where id = 'bb000000-0000-4000-8000-000000000001';
set local role anon;
select is(pg_temp.titles('oranew'), null, 'nobody is shown before they have chosen a name');

select * from finish();
rollback;
