-- Saving an entry with its episodes. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000000', 'b1000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'kit@example.test', '{}'),
  ('00000000-0000-0000-0000-000000000000', 'b2000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'lea@example.test', '{}');
insert into public.media_items (id, kind, title) values
  ('b3000000-0000-0000-0000-000000000001', 'series', 'Show');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b1000000-0000-0000-0000-000000000000","role":"authenticated"}', true);

select lives_ok($$select public.save_entry('{"status":"watching","rating":7,"visibility":"followers"}', null, 'b3000000-0000-0000-0000-000000000001', '{1,1}', '{1,2}')$$, 'adds a title with its episodes');
create temp table mine as select id from public.library_entries;
select results_eq('select status::text, rating::int, visibility::text, current_episode_number from public.library_entries', $$values ('watching', 7, 'followers', 2)$$, 'with everything it was given');
select is((select count(*)::int from public.episode_progress), 2, 'and the episodes');

select is(public.save_entry('{"review":"Good"}', null, 'b3000000-0000-0000-0000-000000000001'), (select id from mine), 'adding it again changes the same entry');
select results_eq('select status::text, rating::int, review from public.library_entries', $$values ('watching', 7, 'Good')$$, 'and only what was sent');
select is((select count(*)::int from public.episode_progress), 2, 'without episodes, they are left alone');

select lives_ok($$select public.save_entry('{"rating":null}', (select id from mine))$$, 'a value can be cleared');
select is((select rating from public.library_entries), null, 'and is');

select throws_ok($$select public.save_entry('{"status":"completed","visibility":"public","review":"Half"}', (select id from mine), null, array_fill(1, array[5001]), array(select generate_series(1, 5001)))$$, '54000', null, 'too many episodes are refused');
select results_eq('select status::text, visibility::text, review from public.library_entries', $$values ('watching', 'followers', 'Good')$$, 'and then nothing at all is saved');

create temp table hers as select id from mine;
select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000000","role":"authenticated"}', true);
select throws_ok($$select public.save_entry('{"status":"dropped"}', (select id from hers))$$, '42501', null, 'nobody changes an entry in another library');
select throws_ok($$select public.save_entry('{}', (select id from hers), null, '{1}', '{9}')$$, '42501', null, 'nor its episodes');
select set_config('request.jwt.claims', '{"sub":"b1000000-0000-0000-0000-000000000000","role":"authenticated"}', true);
select is((select status::text from public.library_entries), 'watching', 'so it stays as it was');

select * from finish();
rollback;
