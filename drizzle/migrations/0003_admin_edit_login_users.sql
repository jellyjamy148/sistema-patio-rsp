grant select (user_id) on public.login_users to authenticated;

create or replace function public.update_login_user(_login_id uuid, _name text, _role public.app_role)
returns void language plpgsql security definer set search_path = public as $$
declare
  caller uuid := auth.uid();
  target uuid;
  clean text := btrim(_name);
begin
  if caller is null or not public.has_role(caller, 'admin') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(clean) < 1 or char_length(clean) > 40 then
    raise exception 'invalid_name' using errcode = '22023';
  end if;
  select user_id into target from public.login_users where id = _login_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if target = caller then
    raise exception 'self_edit' using errcode = '42501';
  end if;
  update public.login_users set name = clean, role = _role where id = _login_id;
  if target is not null then
    delete from public.user_roles where user_id = target and role <> _role;
    insert into public.user_roles (user_id, role) values (target, _role) on conflict do nothing;
  end if;
end;
$$;
revoke execute on function public.update_login_user(uuid, text, public.app_role) from public, anon;
grant execute on function public.update_login_user(uuid, text, public.app_role) to authenticated, service_role;