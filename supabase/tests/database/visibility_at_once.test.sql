-- Who sees a title, for many at once. Run with: npx supabase test db
-- Vi (V) changes hers; Wes (W) tries to change Vi's.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

create function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000', 'ab000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'vi@example.test'),
  ('00000000-0000-0000-0000-000000000000', 'ab000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'wes@example.test');
insert into public.media_items (id, kind, title) values
  ('ac000000-0000-4000-8000-000000000001', 'movie', 'One'),
  ('ac000000-0000-4000-8000-000000000002', 'movie', 'Two'),
  ('ac000000-0000-4000-8000-000000000003', 'movie', 'Three');
insert into public.library_entries (id, user_id, media_item_id, status, visibility) values
  ('ad000000-0000-4000-8000-000000000001', 'ab000000-0000-4000-8000-000000000001', 'ac000000-0000-4000-8000-000000000001', 'completed', 'private'),
  ('ad000000-0000-4000-8000-000000000002', 'ab000000-0000-4000-8000-000000000001', 'ac000000-0000-4000-8000-000000000002', 'planned', 'followers'),
  ('ad000000-0000-4000-8000-000000000003', 'ab000000-0000-4000-8000-000000000001', 'ac000000-0000-4000-8000-000000000003', 'completed', 'private'),
  ('ad000000-0000-4000-8000-000000000004', 'ab000000-0000-4000-8000-000000000002', 'ac000000-0000-4000-8000-000000000001', 'completed', 'private');

create function pg_temp.seen(entry text) returns text language sql as $$
  select visibility::text from public.library_entries where id = entry::uuid;
$$;

set local role authenticated;
select pg_temp.as_user('ab000000-0000-4000-8000-000000000001');
select is(
  public.set_entries_visibility(array['ad000000-0000-4000-8000-000000000001', 'ad000000-0000-4000-8000-000000000002']::uuid[], 'public'),
  2, 'two titles change in one call');
select is(array[pg_temp.seen('ad000000-0000-4000-8000-000000000001'), pg_temp.seen('ad000000-0000-4000-8000-000000000002'), pg_temp.seen('ad000000-0000-4000-8000-000000000003')],
  array['public', 'public', 'private'], 'only the chosen ones');
select is(
  public.set_entries_visibility(array['ad000000-0000-4000-8000-000000000001', 'ad000000-0000-4000-8000-000000000003']::uuid[], 'public'),
  1, 'one already set that way is not counted');
select is(public.set_entries_visibility('{}'::uuid[], 'private'), 0, 'an empty choice changes nothing');

-- Someone else's titles are out of reach, even mixed in with their own.
select pg_temp.as_user('ab000000-0000-4000-8000-000000000002');
select is(
  public.set_entries_visibility(array['ad000000-0000-4000-8000-000000000001', 'ad000000-0000-4000-8000-000000000004']::uuid[], 'followers'),
  1, 'another person changes only their own');
reset role;
select is(pg_temp.seen('ad000000-0000-4000-8000-000000000001'), 'public', 'Vi’s title is untouched');
select is(pg_temp.seen('ad000000-0000-4000-8000-000000000004'), 'followers', 'Wes’s own changed');

set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok(
  $$select public.set_entries_visibility(array['ad000000-0000-4000-8000-000000000001']::uuid[], 'private')$$,
  '42501', null, 'signed out, it cannot be called');
reset role;
select is(pg_temp.seen('ad000000-0000-4000-8000-000000000001'), 'public', 'and nothing changed');

select * from finish();
rollback;
