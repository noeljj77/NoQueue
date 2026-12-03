-- Who sees a title, for many titles at once. Runs as the caller, so the
-- library's own rules decide which rows it may touch: only their own.
create function public.set_entries_visibility(entry_ids uuid[], new_visibility public.visibility)
returns integer
language sql
volatile
set search_path = ''
as $$
  with changed as (
    update public.library_entries
    set visibility = new_visibility
    where user_id = (select auth.uid())
      and id = any(entry_ids)
      and visibility is distinct from new_visibility
    returning 1
  )
  select count(*)::int from changed;
$$;
revoke all on function public.set_entries_visibility(uuid[], public.visibility) from public, anon;
grant execute on function public.set_entries_visibility(uuid[], public.visibility) to authenticated;
