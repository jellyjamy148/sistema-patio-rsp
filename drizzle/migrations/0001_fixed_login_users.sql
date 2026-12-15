create extension if not exists pgcrypto with schema extensions;

create table public.login_users (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  role public.app_role not null,
  sort integer not null default 0,
  pin_hash text not null,
  user_id uuid unique,
  failed_attempts integer not null default 0,
  locked_until timestamptz
);
grant select (id, name, sort) on public.login_users to anon;
grant select (id, name, sort, role) on public.login_users to authenticated;
grant all on public.login_users to service_role;
alter table public.login_users enable row level security;
create policy "login_users_select" on public.login_users for select to anon, authenticated using (true);

create or replace function public.check_login_pin(_login_id uuid, _pin text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare
  u public.login_users%rowtype;
begin
  select * into u from public.login_users where id = _login_id for update;
  if not found then
    return 'wrong';
  end if;
  if u.locked_until is not null and u.locked_until > now() then
    return 'locked';
  end if;
  if u.pin_hash = extensions.crypt(_pin, u.pin_hash) then
    update public.login_users set failed_attempts = 0, locked_until = null where id = u.id;
    return 'ok';
  end if;
  if u.failed_attempts + 1 >= 5 then
    update public.login_users set failed_attempts = 0, locked_until = now() + interval '15 minutes' where id = u.id;
  else
    update public.login_users set failed_attempts = u.failed_attempts + 1 where id = u.id;
  end if;
  return 'wrong';
end;
$$;
revoke execute on function public.check_login_pin(uuid, text) from public, anon, authenticated;
grant execute on function public.check_login_pin(uuid, text) to service_role;