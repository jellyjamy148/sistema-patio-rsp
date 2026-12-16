drop policy "login_users_select" on public.login_users;
revoke select on public.login_users from anon;

create policy "login_users_select" on public.login_users for select to authenticated
  using ((select public.is_staff((select auth.uid()))));

create or replace function public.list_login_names()
returns table (id uuid, name text)
language sql stable security definer set search_path = public as $$
  select l.id, l.name from public.login_users l order by l.sort, l.name limit 100
$$;
revoke execute on function public.list_login_names() from public;
grant execute on function public.list_login_names() to anon, authenticated, service_role;