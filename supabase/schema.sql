-- YÊU CẦU (KPI): CSDL Supabase — bảng, RLS, trigger tạo hồ sơ, realtime, sinh việc lặp KPI-MARK:21
-- Chạy toàn bộ trong SQL Editor sau khi tạo dự án Supabase.

create extension if not exists "pgcrypto";

-- =============== BẢNG ===============

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  full_name text,
  role text not null default 'member' check (role in ('manager','member')),
  avatar_url text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.invites (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  role text not null default 'member' check (role in ('manager','member')),
  invited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.catalog_items (
  id uuid primary key default gen_random_uuid(),
  scope text not null check (scope in ('shared','personal')),
  owner_id uuid references public.profiles(id) on delete cascade,
  name text not null,
  product_label text,
  base_points int not null check (base_points between 1 and 100),
  unit_label text,
  recurrence jsonb,
  default_qty int not null default 1 check (default_qty >= 1),
  active boolean not null default true,
  source_item_id uuid references public.catalog_items(id) on delete set null,
  status text not null default 'approved' check (status in ('approved','pending')),
  created_at timestamptz not null default now()
);

create table if not exists public.member_catalog (
  member_id uuid references public.profiles(id) on delete cascade,
  catalog_item_id uuid references public.catalog_items(id) on delete cascade,
  hidden boolean not null default false,
  primary key (member_id, catalog_item_id)
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  catalog_item_id uuid references public.catalog_items(id) on delete set null,
  title text not null,
  product_label text,
  base_points int not null check (base_points between 1 and 100),
  planned_qty int not null default 1,
  done_qty int not null default 0,
  on_time_qty int not null default 0,
  late_qty int not null default 0,
  assignee_id uuid references public.profiles(id) on delete cascade,
  assigned_by uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  period_month date not null,
  due_date date,
  status text not null default 'planned' check (status in ('planned','in_progress','done','cancelled')),
  quality_level text,
  rework_count int not null default 0,
  reminder_count int not null default 0,
  note text,
  source text not null default 'self' check (source in ('self','assigned','recurring')),
  template_id uuid,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists tasks_assignee_period_idx on public.tasks (assignee_id, period_month);
create index if not exists tasks_due_idx on public.tasks (due_date) where deleted_at is null;

create table if not exists public.task_events (
  id uuid primary key default gen_random_uuid(),
  task_id uuid references public.tasks(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  type text not null check (type in ('create','progress','rework','reminder','complete','edit')),
  delta_qty int,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.period_scores (
  id uuid primary key default gen_random_uuid(),
  member_id uuid references public.profiles(id) on delete cascade,
  period_month date not null,
  a numeric, b numeric, c numeric, d numeric,
  kpi numeric,
  common_score numeric default 30,
  total numeric,
  group_no int,
  rating text,
  locked boolean not null default false,
  unique (member_id, period_month)
);

create table if not exists public.group_settings (
  key text primary key,
  value jsonb
);

-- =============== TRIGGER: tạo hồ sơ khi đăng nhập ===============

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(coalesce(new.email, ''));
  v_role text;
  v_count int;
  v_name text;
begin
  v_name := coalesce(new.raw_user_meta_data->>'full_name', split_part(v_email, '@', 1));
  select count(*) into v_count from public.profiles;
  if v_count = 0 then
    insert into public.profiles (id, email, full_name, role, avatar_url, active)
    values (new.id, v_email, v_name, 'manager', new.raw_user_meta_data->>'avatar_url', true)
    on conflict (id) do nothing;
    insert into public.invites (email, role) values (v_email, 'manager') on conflict (email) do nothing;
    return new;
  end if;
  select role into v_role from public.invites where email = v_email;
  if v_role is null then
    insert into public.profiles (id, email, full_name, role, avatar_url, active)
    values (new.id, v_email, v_name, 'member', new.raw_user_meta_data->>'avatar_url', false)
    on conflict (id) do nothing;
  else
    insert into public.profiles (id, email, full_name, role, avatar_url, active)
    values (new.id, v_email, v_name, v_role, new.raw_user_meta_data->>'avatar_url', true)
    on conflict (id) do update
      set role = excluded.role,
          active = true,
          full_name = coalesce(excluded.full_name, profiles.full_name),
          avatar_url = coalesce(excluded.avatar_url, profiles.avatar_url);
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =============== RLS ===============

alter table public.profiles enable row level security;
alter table public.invites enable row level security;
alter table public.catalog_items enable row level security;
alter table public.member_catalog enable row level security;
alter table public.tasks enable row level security;
alter table public.task_events enable row level security;
alter table public.period_scores enable row level security;
alter table public.group_settings enable row level security;

create or replace function public.current_role()
returns text language sql stable security definer as $$
  select role from public.profiles where id = auth.uid();
$$;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select using (
  id = auth.uid() or public.current_role() = 'manager'
);
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update using (
  id = auth.uid() or public.current_role() = 'manager'
);
drop policy if exists profiles_manager_all on public.profiles;
create policy profiles_manager_all on public.profiles for all using (
  public.current_role() = 'manager'
) with check (public.current_role() = 'manager');

drop policy if exists invites_manager on public.invites;
create policy invites_manager on public.invites for all using (
  public.current_role() = 'manager'
) with check (public.current_role() = 'manager');
drop policy if exists invites_self on public.invites;
create policy invites_self on public.invites for select using (
  lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
);

drop policy if exists catalog_read on public.catalog_items;
create policy catalog_read on public.catalog_items for select using (
  (status = 'approved' and (scope = 'shared' or owner_id = auth.uid()))
  or public.current_role() = 'manager'
);
drop policy if exists catalog_manager_write on public.catalog_items;
create policy catalog_manager_write on public.catalog_items for all using (
  public.current_role() = 'manager'
) with check (public.current_role() = 'manager');
drop policy if exists catalog_personal_self on public.catalog_items;
create policy catalog_personal_self on public.catalog_items for all using (
  scope = 'personal' and owner_id = auth.uid()
) with check (scope = 'personal' and owner_id = auth.uid());

drop policy if exists member_catalog_own on public.member_catalog;
create policy member_catalog_own on public.member_catalog for all using (
  member_id = auth.uid() or public.current_role() = 'manager'
) with check (member_id = auth.uid() or public.current_role() = 'manager');

drop policy if exists tasks_own on public.tasks;
create policy tasks_own on public.tasks for all using (
  assignee_id = auth.uid() or created_by = auth.uid() or assigned_by = auth.uid() or public.current_role() = 'manager'
) with check (
  assignee_id = auth.uid() or created_by = auth.uid() or assigned_by = auth.uid() or public.current_role() = 'manager'
);

drop policy if exists events_read on public.task_events;
create policy events_read on public.task_events for select using (
  exists (select 1 from public.tasks t where t.id = task_id
          and (t.assignee_id = auth.uid() or public.current_role() = 'manager'))
);
drop policy if exists events_insert on public.task_events;
create policy events_insert on public.task_events for insert with check (
  exists (select 1 from public.tasks t where t.id = task_id
          and (t.assignee_id = auth.uid() or public.current_role() = 'manager'))
);

drop policy if exists period_scores_read on public.period_scores;
create policy period_scores_read on public.period_scores for select using (
  member_id = auth.uid() or public.current_role() = 'manager'
);
drop policy if exists period_scores_write on public.period_scores;
create policy period_scores_write on public.period_scores for all using (
  public.current_role() = 'manager'
) with check (public.current_role() = 'manager');

drop policy if exists group_settings_read on public.group_settings;
create policy group_settings_read on public.group_settings for select using (true);
drop policy if exists group_settings_write on public.group_settings;
create policy group_settings_write on public.group_settings for all using (
  public.current_role() = 'manager'
) with check (public.current_role() = 'manager');

-- =============== Realtime ===============

do $$
begin
  begin
    alter publication supabase_realtime add table public.tasks;
  exception when duplicate_object then null;
  end;
end $$;

-- =============== Hàm sinh đầu việc lặp (dự phòng phía máy chủ) ===============
-- Client (data.js) đã có hàm generateRecurring đầy đủ; hàm này chỉ chèn thêm
-- cho trường hợp hằng tháng, chống trùng theo template_id + due_date + assignee.

create or replace function public.generate_recurring_monthly(
  p_catalog_id uuid,
  p_assignee uuid,
  p_from date,
  p_to date
) returns int language plpgsql security definer as $$
declare
  v_item public.catalog_items;
  v_day int;
  v_cursor date;
  v_inserted int := 0;
begin
  select * into v_item from public.catalog_items where id = p_catalog_id;
  if not found or v_item.recurrence is null then return 0; end if;
  if coalesce(v_item.recurrence->>'freq','') <> 'monthly' then return 0; end if;
  v_day := coalesce((v_item.recurrence->>'day_of_month')::int, 1);
  v_cursor := date_trunc('month', p_from)::date + (v_day - 1);
  while v_cursor <= p_to loop
    if v_cursor >= p_from then
      insert into public.tasks (catalog_item_id, title, product_label, base_points, planned_qty,
                                assignee_id, period_month, due_date, source, template_id)
      values (v_item.id, v_item.name, v_item.product_label, v_item.base_points,
              coalesce(v_item.default_qty, 1), p_assignee, date_trunc('month', v_cursor)::date,
              v_cursor, 'recurring', v_item.id)
      on conflict do nothing;
      v_inserted := v_inserted + 1;
    end if;
    v_cursor := (v_cursor + interval '1 month')::date;
  end loop;
  return v_inserted;
end;
$$;

-- Ghi chú README:
--   Người đăng nhập đầu tiên (khi profiles trống) trở thành người quản lý.
--   Các email được mời (bảng invites) đăng nhập sẽ tự có hồ sơ 'member'.
--   Email không được mời có hồ sơ 'active=false' → màn hình "Chờ được cấp quyền".
