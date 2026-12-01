-- LOCAL DEVELOPMENT SEED ONLY — applied by `npx supabase db reset` on the local
-- stack, never on the hosted project. Two test accounts so sign-in, profiles and
-- privacy can be tried without Google OAuth:
--
--   alex@example.test / noqueue-local-dev
--   sam@example.test  / noqueue-local-dev
--
-- The app shows an email/password form for these only when it runs in dev mode
-- against a localhost Supabase URL.

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
values
  ('00000000-0000-0000-0000-000000000000', 'a1e10000-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
   'alex@example.test', extensions.crypt('noqueue-local-dev', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"full_name":"Alex (test)"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', 'a1e10000-0000-4000-8000-000000000002', 'authenticated', 'authenticated',
   'sam@example.test', extensions.crypt('noqueue-local-dev', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"full_name":"Sam (test)"}', now(), now(), '', '', '', '');

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       now(), now(), now()
from auth.users u
where u.email in ('alex@example.test', 'sam@example.test');

-- As if both had chosen a name.
update public.profiles p set username = split_part(u.email, '@', 1) || '.test', display_name = u.raw_user_meta_data ->> 'full_name', is_set_up = true
from auth.users u where u.id = p.id and u.email in ('alex@example.test', 'sam@example.test');
