-- YÊU CẦU (KPI): quyền quản trị; chạy SAU schema.sql, security.sql, upgrade.sql KPI-MARK:82
alter table public.profiles add column if not exists is_admin boolean not null default false;
alter table public.invites add column if not exists is_admin boolean not null default false;
alter table public.invites add column if not exists full_name text;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin and p.active);
$$;

create or replace function public.is_manager()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p
                 where p.id = auth.uid() and p.active and (p.role = 'manager' or p.is_admin));
$$;

create or replace function public.guard_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin()
     and (new.role is distinct from old.role or new.active is distinct from old.active
          or new.is_admin is distinct from old.is_admin or new.email is distinct from old.email) then
    raise exception 'Chỉ quản trị viên được đổi quyền hoặc trạng thái';
  end if;
  if old.is_admin and old.active and (not new.is_admin or not new.active)
     and not exists (select 1 from public.profiles p where p.id <> old.id and p.is_admin and p.active) then
    raise exception 'Phải còn ít nhất một quản trị viên';
  end if;
  return new;
end $$;

create or replace function public.sync_invite()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    update public.profiles set active = false
      where lower(email) = lower(old.email) and id is distinct from auth.uid();
    return old;
  end if;
  update public.profiles
    set active = true, role = new.role, is_admin = new.is_admin,
        full_name = coalesce(nullif(new.full_name, ''), full_name)
    where lower(email) = new.email;
  return new;
end $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(coalesce(new.email, ''));
  v_name text;
  v_count int;
  v_inv public.invites%rowtype;
begin
  v_name := coalesce(new.raw_user_meta_data->>'full_name', split_part(v_email, '@', 1));
  select count(*) into v_count from public.profiles;
  if v_count = 0 then
    insert into public.profiles (id, email, full_name, role, is_admin, avatar_url, active)
    values (new.id, v_email, v_name, 'manager', true, new.raw_user_meta_data->>'avatar_url', true)
    on conflict (id) do nothing;
    insert into public.invites (email, role, is_admin) values (v_email, 'manager', true)
    on conflict (email) do nothing;
    return new;
  end if;
  select * into v_inv from public.invites where email = v_email;
  insert into public.profiles (id, email, full_name, role, is_admin, avatar_url, active)
  values (new.id, v_email, coalesce(nullif(v_inv.full_name, ''), v_name), coalesce(v_inv.role, 'member'),
          coalesce(v_inv.is_admin, false), new.raw_user_meta_data->>'avatar_url', v_inv.id is not null)
  on conflict (id) do nothing;
  return new;
end $$;

drop policy if exists profiles_manager_all on public.profiles;
drop policy if exists profiles_admin_all on public.profiles;
create policy profiles_admin_all on public.profiles for all
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update using (id = auth.uid() or public.is_admin());

drop policy if exists invites_manager on public.invites;
drop policy if exists invites_admin on public.invites;
create policy invites_admin on public.invites for all
  using (public.is_admin()) with check (public.is_admin());

update public.profiles set is_admin = true
where id = (select id from public.profiles where role = 'manager' and active order by created_at limit 1)
  and not exists (select 1 from public.profiles where is_admin);
update public.invites i set is_admin = p.is_admin, role = p.role
from public.profiles p where lower(p.email) = i.email and p.active;
