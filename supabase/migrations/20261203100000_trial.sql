-- Try it without a Google account. A trial is an anonymous sign-in: a real
-- account with a library of its own, walled off from everyone else and removed
-- a day after it starts.
--   * Nobody can find, follow or see a trial account, or anything in it.
--   * A trial can't follow, request or report anyone, choose a username or
--     upload images.
--   * It can look at what any signed-in stranger could.

-- ---------------------------------------------------------------------------
-- Who is on a trial. Read from the sign-in itself, so nobody can switch it.
-- ---------------------------------------------------------------------------
create function private.is_trial(target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select u.is_anonymous from auth.users u where u.id = target), false);
$$;
revoke all on function private.is_trial(uuid) from public, anon;
-- Policies run as the caller, who therefore needs to reach it.
grant execute on function private.is_trial(uuid) to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username, display_name)
  values (new.id, private.neutral_username(), case when new.is_anonymous then 'Guest' else 'New viewer' end);
  insert into public.user_preferences (user_id) values (new.id);
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Nobody else sees a trial account. Its own owner sees everything, as before.
-- ---------------------------------------------------------------------------
create or replace function private.can_view_profile(viewer uuid, owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    viewer is not null
    and (
      viewer = owner
      or (
        not private.is_trial(owner)
        and not private.is_blocked_between(viewer, owner)
        and (
          exists (select 1 from public.profiles p where p.id = owner and p.profile_visibility = 'public')
          or private.is_accepted_follower(viewer, owner)
        )
      )
    );
$$;

create or replace function private.can_view_record(viewer uuid, owner uuid, record_visibility public.visibility)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    viewer is not null
    and (
      viewer = owner
      or (
        not private.is_trial(owner)
        and not private.is_blocked_between(viewer, owner)
        and (
          (record_visibility = 'public' and private.can_view_profile(viewer, owner))
          or (record_visibility = 'followers' and private.is_accepted_follower(viewer, owner))
        )
      )
    );
$$;

-- A trial never gets a name of its own, so it can't be found, opened or linked to.
create function private.trial_profile_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.is_trial(new.id)
    and (new.is_set_up or new.username is distinct from old.username) then
    raise exception 'a trial account keeps its name' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.trial_profile_guard() from public, anon, authenticated;
create trigger profiles_trial_guard before update on public.profiles
  for each row execute function private.trial_profile_guard();

-- ---------------------------------------------------------------------------
-- Nothing reaches anyone from a trial: no follows either way, no reports.
-- ---------------------------------------------------------------------------
drop policy "follows: request as self" on public.follows;
create policy "follows: request as self" on public.follows
  for insert to authenticated
  with check (
    follower_id = (select auth.uid())
    and not private.is_trial(follower_id)
    and not private.is_trial(followed_id)
  );

drop policy "reports: reporter inserts" on public.user_reports;
create policy "reports: reporter inserts" on public.user_reports
  for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and status = 'open'
    and not private.is_trial(reporter_id)
  );

-- No images: they'd outlive the trial in storage.
create or replace function private.has_image_room(target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not private.is_trial(target)
    and (select count(*) < 20 from storage.objects
         where bucket_id = 'profile-media' and (storage.foldername(name))[1] = target::text);
$$;

-- ---------------------------------------------------------------------------
-- A day after it starts, a trial is removed with everything in it.
-- ---------------------------------------------------------------------------
create function private.remove_old_trials()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  trial uuid;
  removed integer := 0;
begin
  for trial in
    select u.id from auth.users u
    where u.is_anonymous and u.created_at < now() - interval '24 hours'
  loop
    perform public.purge_manual_titles(trial);
    delete from auth.users where id = trial;
    removed := removed + 1;
  end loop;
  return removed;
end;
$$;
revoke all on function private.remove_old_trials() from public, anon, authenticated;

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('remove-old-trials', '17 * * * *', 'select private.remove_old_trials()');
