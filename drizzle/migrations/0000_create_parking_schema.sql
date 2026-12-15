create type public.app_role as enum ('admin', 'funcionario');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  created_at timestamptz not null default now()
);
grant select on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);
grant select, insert, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
create or replace function public.is_staff(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
revoke execute on function public.is_staff(uuid) from public, anon;
grant execute on function public.is_staff(uuid) to authenticated, service_role;

create policy "profiles_select" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create policy "roles_select" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "roles_insert" on public.user_roles for insert to authenticated
  with check (role = 'funcionario' and (select public.has_role((select auth.uid()), 'admin')));
create policy "roles_delete" on public.user_roles for delete to authenticated
  using (role = 'funcionario' and (select public.has_role((select auth.uid()), 'admin')));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, coalesce(new.email, ''))
  on conflict (id) do nothing;
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  end if;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.settings (
  id boolean primary key default true check (id),
  lot_name text not null default 'Pátio RSP',
  daily_rate numeric(10,2) not null default 8.50 check (daily_rate >= 0)
);
grant select, update on public.settings to authenticated;
grant all on public.settings to service_role;
alter table public.settings enable row level security;
create policy "settings_select" on public.settings for select to authenticated
  using ((select public.is_staff((select auth.uid()))));
create policy "settings_update" on public.settings for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
insert into public.settings default values;

create table public.stays (
  id uuid primary key default gen_random_uuid(),
  plate text not null,
  vehicle_model text not null default '',
  color text not null default '',
  customer_name text not null default '',
  customer_phone text not null default '',
  notes text not null default '',
  entry_at timestamptz not null default now(),
  exit_at timestamptz,
  daily_rate numeric(10,2) not null check (daily_rate >= 0),
  days_charged integer,
  amount_due numeric(10,2),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
create index stays_entry_idx on public.stays (entry_at desc);
create index stays_plate_idx on public.stays (plate);
grant select, insert, update, delete on public.stays to authenticated;
grant all on public.stays to service_role;
alter table public.stays enable row level security;
create policy "stays_select" on public.stays for select to authenticated
  using ((select public.is_staff((select auth.uid()))));
create policy "stays_insert" on public.stays for insert to authenticated
  with check ((select public.is_staff((select auth.uid()))));
create policy "stays_update" on public.stays for update to authenticated
  using ((select public.is_staff((select auth.uid()))))
  with check ((select public.is_staff((select auth.uid()))));
create policy "stays_delete" on public.stays for delete to authenticated
  using ((select public.is_staff((select auth.uid()))));

create table public.stay_photos (
  id uuid primary key default gen_random_uuid(),
  stay_id uuid not null references public.stays(id) on delete cascade,
  path text not null,
  created_at timestamptz not null default now()
);
create index stay_photos_stay_idx on public.stay_photos (stay_id);
grant select, insert, delete on public.stay_photos to authenticated;
grant all on public.stay_photos to service_role;
alter table public.stay_photos enable row level security;
create policy "photos_select" on public.stay_photos for select to authenticated
  using ((select public.is_staff((select auth.uid()))));
create policy "photos_insert" on public.stay_photos for insert to authenticated
  with check ((select public.is_staff((select auth.uid()))));
create policy "photos_delete" on public.stay_photos for delete to authenticated
  using ((select public.is_staff((select auth.uid()))));

create policy "vehicle_photos_select" on storage.objects for select to authenticated
  using (bucket_id = 'vehicle-photos' and (select public.is_staff((select auth.uid()))));
create policy "vehicle_photos_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'vehicle-photos' and (select public.is_staff((select auth.uid()))));
create policy "vehicle_photos_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'vehicle-photos' and (select public.is_staff((select auth.uid()))));