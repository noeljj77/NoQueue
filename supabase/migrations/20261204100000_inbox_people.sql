-- The inbox counts people with accounts; trials come and go within a day.
create or replace function public.get_admin_inbox()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'reports', coalesce((
      select jsonb_agg(x order by x.created_at desc) from (
        select r.id, r.content_type, r.reason, r.status, r.created_at,
          a.username as reporter, b.username as reported
        from public.user_reports r
        join public.profiles a on a.id = r.reporter_id
        join public.profiles b on b.id = r.reported_user_id
        order by r.created_at desc limit 200) x), '[]'::jsonb),
    'errors', coalesce((
      select jsonb_agg(x order by x.last_seen desc) from (
        select e.message, e.page, e.version, count(*)::int as times, max(e.created_at) as last_seen
        from public.client_errors e
        group by e.message, e.page, e.version
        order by max(e.created_at) desc limit 100) x), '[]'::jsonb),
    'people', (select count(*)::int from public.profiles p where not private.is_trial(p.id)));
end;
$$;
