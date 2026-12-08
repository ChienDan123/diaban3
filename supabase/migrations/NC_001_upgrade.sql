-- YÊU CẦU (NC): nâng cấp dữ liệu; chạy SAU schema.sql, security.sql, upgrade.sql, admin.sql NC-MARK:10

-- 1) Tổ
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

-- 2) Cột và ràng buộc mới của profiles, invites
alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists must_change_password boolean not null default false;
alter table public.profiles add column if not exists disabled boolean not null default false;
alter table public.profiles add column if not exists team_id uuid references public.teams(id) on delete set null;
create unique index if not exists profiles_username_lower_key on public.profiles (lower(username)) where username is not null;

do $$
begin
  alter table public.profiles add constraint profiles_username_format
    check (username is null or username ~ '^[A-Za-z0-9._]{3,32}$');
exception when duplicate_object then null;
end $$;

-- Giữ giá trị manager đang lưu, thêm lead và deputy. Cờ is_admin vẫn là dấu hiệu quản trị duy nhất.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('manager', 'lead', 'deputy', 'member'));
alter table public.invites drop constraint if exists invites_role_check;
alter table public.invites add constraint invites_role_check check (role in ('manager', 'lead', 'deputy', 'member'));

-- 3) Hàm kiểm quyền dùng chung (RLS dùng các hàm này, giao diện dùng canManage trong roles.js)
create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active and not disabled);
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin and p.active and not p.disabled);
$$;

create or replace function public.is_manager()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p
                 where p.id = auth.uid() and p.active and not p.disabled
                   and (p.role in ('manager', 'lead', 'deputy') or p.is_admin));
$$;

-- Người gọi quản lý được thành viên p_target: admin, hoặc manager/lead/deputy cùng tổ.
create or replace function public.can_manage_member(p_target uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles me
    where me.id = auth.uid() and me.active and not me.disabled
      and (me.is_admin or (
        me.role in ('manager', 'lead', 'deputy')
        and exists (select 1 from public.profiles t
                    where t.id = p_target and t.team_id is not distinct from me.team_id)))
  );
$$;

create or replace function public.guard_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin()
     and (new.role is distinct from old.role or new.active is distinct from old.active
          or new.is_admin is distinct from old.is_admin or new.email is distinct from old.email
          or new.username is distinct from old.username or new.disabled is distinct from old.disabled
          or new.team_id is distinct from old.team_id
          or new.must_change_password is distinct from old.must_change_password) then
    raise exception 'Chỉ quản trị viên được đổi quyền, tên đăng nhập hoặc trạng thái';
  end if;
  if old.is_admin and old.active and not old.disabled
     and (not new.is_admin or not new.active or new.disabled)
     and not exists (select 1 from public.profiles p
                     where p.id <> old.id and p.is_admin and p.active and not p.disabled) then
    raise exception 'Phải còn ít nhất một quản trị viên';
  end if;
  return new;
end $$;

-- 4) Bảng mới
create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  period_type text not null check (period_type in ('week', 'month')),
  period_start date not null,
  period_end date not null,
  status text not null default 'active' check (status in ('draft', 'active', 'closed')),
  created_at timestamptz not null default now(),
  check (period_end >= period_start),
  unique (owner_id, period_type, period_start)
);

create table if not exists public.plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete set null,
  catalog_item_id uuid references public.catalog_items(id) on delete set null,
  title text not null,
  unit_label text,
  target_qty int not null check (target_qty > 0),
  deadline date,
  note text check (note is null or note !~ '\d{12}')
);
create index if not exists plan_items_plan_idx on public.plan_items (plan_id);

create table if not exists public.progress_logs (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  log_date date not null default current_date,
  qty int not null default 1 check (qty > 0),
  note text check (note is null or note !~ '\d{12}'),
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists progress_logs_task_idx on public.progress_logs (task_id, log_date);
create index if not exists progress_logs_user_idx on public.progress_logs (user_id, log_date);

create table if not exists public.login_attempts (
  id bigserial primary key,
  username text not null,
  failed_at timestamptz not null default now()
);
create index if not exists login_attempts_user_idx on public.login_attempts (username, failed_at);

-- Tự tách thẻ #từ-khóa trong ghi chú
create or replace function public.extract_log_tags()
returns trigger language plpgsql as $$
begin
  new.tags := array(
    select distinct lower(x[1])
    from regexp_matches(coalesce(new.note, ''), '#([^\s#.,;:!?()]+)', 'g') as t(x)
  );
  return new;
end $$;
drop trigger if exists progress_logs_tags on public.progress_logs;
create trigger progress_logs_tags before insert or update of note on public.progress_logs
  for each row execute function public.extract_log_tags();

-- Đồng bộ tasks.done_qty từ các báo cáo tiến độ (chỉ chạy khi có thao tác trên progress_logs)
create or replace function public.sync_task_from_logs()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_task uuid := coalesce(new.task_id, old.task_id);
  v_planned int;
  v_due date;
  v_cur text;
  v_sum int;
  v_late int;
  v_done int;
begin
  select planned_qty, due_date, status into v_planned, v_due, v_cur from public.tasks where id = v_task;
  if not found then
    return coalesce(new, old);
  end if;
  select coalesce(sum(qty), 0),
         coalesce(sum(qty) filter (where v_due is not null and log_date > v_due), 0)
    into v_sum, v_late
    from public.progress_logs where task_id = v_task and deleted_at is null;
  v_done := least(v_planned, v_sum);
  v_late := least(v_late, v_done);
  update public.tasks set
    done_qty = v_done,
    late_qty = v_late,
    on_time_qty = v_done - v_late,
    status = case when v_cur = 'cancelled' then v_cur
                  when v_done >= v_planned then 'done'
                  when v_done > 0 then 'in_progress'
                  else 'planned' end,
    completed_at = case when v_cur <> 'cancelled' and v_done >= v_planned
                        then coalesce(completed_at, now()) else null end
  where id = v_task;
  return coalesce(new, old);
end $$;
drop trigger if exists progress_logs_sync on public.progress_logs;
create trigger progress_logs_sync after insert or update or delete on public.progress_logs
  for each row execute function public.sync_task_from_logs();

-- 5) Đăng nhập bằng tên đăng nhập: tra email nội bộ, khóa tạm 15 phút sau 5 lần sai
create or replace function public.login_lookup(p_username text)
returns text language sql stable security definer set search_path = public as $$
  select p.email
  from public.profiles p
  where lower(p.username) = lower(trim(coalesce(p_username, '')))
    and p.active and not p.disabled
    and (select count(*) from public.login_attempts a
         where a.username = lower(p.username) and a.failed_at > now() - interval '15 minutes') < 5
  limit 1;
$$;

create or replace function public.login_report_failure(p_username text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_name text := lower(trim(coalesce(p_username, '')));
begin
  if not exists (select 1 from public.profiles where lower(username) = v_name) then
    return;
  end if;
  delete from public.login_attempts where failed_at < now() - interval '1 day';
  insert into public.login_attempts (username) values (v_name);
end $$;

create or replace function public.login_report_success()
returns void language sql security definer set search_path = public as $$
  delete from public.login_attempts
  where username = (select lower(username) from public.profiles where id = auth.uid());
$$;

-- 6) Kiểm tra hệ thống (chỉ admin)
create or replace function public.system_check()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_name text;
  v_oid oid;
  v_tables jsonb := '[]'::jsonb;
  v_funcs jsonb := '[]'::jsonb;
  v_cols jsonb := '[]'::jsonb;
  v_cons jsonb;
begin
  if not public.is_admin() then
    raise exception 'Chỉ quản trị viên được kiểm tra hệ thống';
  end if;
  foreach v_name in array array['profiles', 'invites', 'catalog_items', 'member_catalog', 'tasks', 'task_events',
      'period_scores', 'group_settings', 'teams', 'plans', 'plan_items', 'progress_logs', 'login_attempts'] loop
    v_oid := to_regclass('public.' || v_name);
    v_tables := v_tables || jsonb_build_array(jsonb_build_object(
      'name', v_name,
      'exists', v_oid is not null,
      'rls', coalesce((select c.relrowsecurity from pg_class c where c.oid = v_oid), false),
      'policies', (select count(*) from pg_policies where schemaname = 'public' and tablename = v_name),
      'anon_access', case when v_oid is null then false
                          else has_table_privilege('anon', v_oid, 'SELECT,INSERT,UPDATE,DELETE') end
    ));
  end loop;
  foreach v_name in array array['login_lookup', 'login_report_failure', 'login_report_success', 'system_check',
      'is_admin', 'is_manager', 'is_active_user', 'can_manage_member'] loop
    v_funcs := v_funcs || jsonb_build_array(jsonb_build_object(
      'name', v_name,
      'exists', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                        where n.nspname = 'public' and p.proname = v_name)
    ));
  end loop;
  foreach v_name in array array['profiles.username', 'profiles.must_change_password', 'profiles.disabled',
      'profiles.team_id'] loop
    v_cols := v_cols || jsonb_build_array(jsonb_build_object(
      'name', v_name,
      'exists', exists (select 1 from information_schema.columns
                        where table_schema = 'public' and table_name = split_part(v_name, '.', 1)
                          and column_name = split_part(v_name, '.', 2))
    ));
  end loop;
  v_cons := jsonb_build_array(
    jsonb_build_object('name', 'profiles_username_format',
      'ok', exists (select 1 from pg_constraint where conname = 'profiles_username_format')),
    jsonb_build_object('name', 'profiles_username_lower_key',
      'ok', exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'profiles_username_lower_key')),
    jsonb_build_object('name', 'profiles_role_check',
      'ok', exists (select 1 from pg_constraint where conname = 'profiles_role_check'
                    and pg_get_constraintdef(oid) like '%lead%' and pg_get_constraintdef(oid) like '%deputy%'))
  );
  return jsonb_build_object(
    'tables', v_tables,
    'functions', v_funcs,
    'columns', v_cols,
    'constraints', v_cons,
    'admin_count', (select count(*) from public.profiles where is_admin and active and not disabled),
    'admin_must_change_password', exists (select 1 from public.profiles
                                          where is_admin and active and not disabled and must_change_password),
    'realtime_tasks', exists (select 1 from pg_publication_tables
                              where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tasks')
  );
end $$;

-- 7) Cài đặt ngày làm việc và ngày nghỉ (dùng cho schedule.js)
insert into public.group_settings (key, value) values
  ('workdays', '[1,2,3,4,5]'::jsonb),
  ('holidays', '[]'::jsonb)
on conflict (key) do nothing;

-- 8) RLS cho bảng mới
alter table public.teams enable row level security;
alter table public.plans enable row level security;
alter table public.plan_items enable row level security;
alter table public.progress_logs enable row level security;
alter table public.login_attempts enable row level security;

drop policy if exists teams_read on public.teams;
create policy teams_read on public.teams for select using (public.is_active_user());
drop policy if exists teams_admin on public.teams;
create policy teams_admin on public.teams for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists plans_access on public.plans;
create policy plans_access on public.plans for all
  using (owner_id = auth.uid() or public.can_manage_member(owner_id))
  with check ((owner_id = auth.uid() and public.is_active_user()) or public.can_manage_member(owner_id));

drop policy if exists plan_items_access on public.plan_items;
create policy plan_items_access on public.plan_items for all
  using (exists (select 1 from public.plans p
                 where p.id = plan_id and (p.owner_id = auth.uid() or public.can_manage_member(p.owner_id))))
  with check (exists (select 1 from public.plans p
                      where p.id = plan_id
                        and ((p.owner_id = auth.uid() and public.is_active_user()) or public.can_manage_member(p.owner_id))));

drop policy if exists progress_logs_read on public.progress_logs;
create policy progress_logs_read on public.progress_logs for select
  using (user_id = auth.uid() or public.can_manage_member(user_id));
drop policy if exists progress_logs_insert on public.progress_logs;
create policy progress_logs_insert on public.progress_logs for insert
  with check (user_id = auth.uid() and public.is_active_user()
              and exists (select 1 from public.tasks t where t.id = task_id and t.assignee_id = auth.uid()));
drop policy if exists progress_logs_update on public.progress_logs;
create policy progress_logs_update on public.progress_logs for update
  using (user_id = auth.uid() and created_at > now() - interval '7 days')
  with check (user_id = auth.uid()
              and exists (select 1 from public.tasks t where t.id = task_id and t.assignee_id = auth.uid()));

-- login_attempts không có policy: chỉ các hàm security definer ở trên được ghi và đọc.

-- 9) Siết RLS của bảng cũ theo tổ: thành viên chỉ thấy dữ liệu của mình, lead/deputy chỉ thấy tổ mình
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select
  using (id = auth.uid() or public.can_manage_member(id));

drop policy if exists tasks_own on public.tasks;
create policy tasks_own on public.tasks for all
  using ((assignee_id = auth.uid() and public.is_active_user())
         or public.can_manage_member(assignee_id)
         or (assignee_id is null and public.is_manager()))
  with check ((assignee_id = auth.uid() and public.is_active_user())
              or public.can_manage_member(assignee_id)
              or (assignee_id is null and public.is_manager()));

drop policy if exists events_read on public.task_events;
create policy events_read on public.task_events for select using (
  exists (select 1 from public.tasks t
          where t.id = task_id and (t.assignee_id = auth.uid() or public.can_manage_member(t.assignee_id)))
);
drop policy if exists events_insert on public.task_events;
create policy events_insert on public.task_events for insert with check (
  actor_id = auth.uid()
  and exists (select 1 from public.tasks t
              where t.id = task_id and (t.assignee_id = auth.uid() or public.can_manage_member(t.assignee_id)))
);

drop policy if exists period_scores_read on public.period_scores;
create policy period_scores_read on public.period_scores for select
  using ((member_id = auth.uid() and public.is_active_user()) or public.can_manage_member(member_id));
drop policy if exists period_scores_write on public.period_scores;
create policy period_scores_write on public.period_scores for all
  using (public.can_manage_member(member_id)) with check (public.can_manage_member(member_id));

-- 10) Realtime cho báo cáo tiến độ
do $$
begin
  begin
    alter publication supabase_realtime add table public.progress_logs;
  exception when duplicate_object then null;
  end;
end $$;

-- 11) Thu hồi quyền của vai trò anon; chỉ hai hàm đăng nhập được gọi ẩn danh
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon, public;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke execute on functions from anon, public;
grant execute on all functions in schema public to authenticated;
grant execute on function public.login_lookup(text) to anon;
grant execute on function public.login_report_failure(text) to anon;
