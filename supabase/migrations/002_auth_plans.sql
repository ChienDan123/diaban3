-- YÊU CẦU (KPI2): cột đăng nhập, bảng kế hoạch/tiến độ/ngày nghỉ, RLS, hàm kiểm tra hệ thống. KPI2-MARK:1
-- Chỉ dùng ALTER/CREATE IF NOT EXISTS, không xóa dữ liệu đang có.

alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists must_change_password boolean not null default false;

-- YÊU CẦU (KPI2): cột ngày bắt đầu riêng của đầu việc mà test kpi2-plan đòi; chưa có trong mọi file SQL (findstr chỉ thấy dòng 102). KPI2-MARK:9
alter table public.tasks add column if not exists start_date date;
alter table public.profiles add column if not exists role text;
create unique index if not exists profiles_username_uidx
  on public.profiles (lower(username)) where username is not null;

-- YÊU CẦU (KPI2): bổ sung đủ 4 vai trò nếu cột role là kiểu enum. KPI2-MARK:2
do $$
declare tn text; r text;
begin
  select format('%I.%I', n.nspname, t.typname) into tn
  from pg_attribute a
  join pg_type t on t.oid = a.atttypid
  join pg_namespace n on n.oid = t.typnamespace
  where a.attrelid = 'public.profiles'::regclass and a.attname = 'role' and t.typtype = 'e';
  if tn is not null then
    foreach r in array array['admin','leader','deputy','member'] loop
      execute format('alter type %s add value if not exists %L', tn, r);
    end loop;
  end if;
  if exists (select 1 from pg_constraint
             where conrelid = 'public.profiles'::regclass and contype = 'c'
               and pg_get_constraintdef(oid) ilike '%role%') then
    raise notice 'profiles co rang buoc CHECK tren role: can kiem tra da cho phep du 4 vai tro admin, leader, deputy, member';
  end if;
end $$;

create or replace function public.kpi_my_role()
returns text language sql stable security definer set search_path = public as $$
  select role::text from public.profiles where id = auth.uid()
$$;
create or replace function public.kpi_is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select p.is_admin and p.active from public.profiles p where p.id = auth.uid()), false) -- YÊU CẦU (KPI2): admin là cờ profiles.is_admin, không phải role 'admin'. KPI2-MARK:29
$$;
create or replace function public.kpi_is_manager()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.kpi_my_role() in ('admin','leader','deputy'), false)
$$;
revoke all on function public.kpi_my_role() from public, anon;
revoke all on function public.kpi_is_admin() from public, anon;
revoke all on function public.kpi_is_manager() from public, anon;
grant execute on function public.kpi_my_role() to authenticated;
grant execute on function public.kpi_is_admin() to authenticated;
grant execute on function public.kpi_is_manager() to authenticated;

-- YÊU CẦU (KPI2): cột mới cho tasks phục vụ chia chỉ tiêu. KPI2-MARK:3
alter table public.tasks add column if not exists target_qty integer;
alter table public.tasks add column if not exists unit text;
alter table public.tasks add column if not exists work_days_override smallint[];

-- YÊU CẦU (KPI2): bảng mới. Kiểu cột id của tasks được đọc từ CSDL thật, không đoán. KPI2-MARK:4
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.holidays (
  id uuid primary key default gen_random_uuid(),
  holiday_date date not null unique,
  name text,
  created_at timestamptz not null default now()
);
create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('week','month')),
  period_start date not null,
  period_end date not null,
  title text not null default '',
  created_at timestamptz not null default now(),
  check (period_end >= period_start)
);
create index if not exists plans_owner_idx on public.plans (owner_id, period_start);

do $$
declare tid text;
begin
  select format_type(a.atttypid, a.atttypmod) into tid
  from pg_attribute a
  where a.attrelid = 'public.tasks'::regclass and a.attname = 'id' and not a.attisdropped;
  if tid is null then
    raise exception 'Khong tim thay cot id cua bang tasks';
  end if;

  execute format($f$
    create table if not exists public.plan_items (
      id uuid primary key default gen_random_uuid(),
      plan_id uuid not null references public.plans(id) on delete cascade,
      task_id %s references public.tasks(id) on delete set null,
      title text not null default '',
      target_qty integer not null default 1 check (target_qty >= 0),
      unit text,
      start_date date,
      due_date date,
      note text,
      sort_order integer not null default 0,
      created_at timestamptz not null default now()
    )$f$, tid);

  execute format($f$
    create table if not exists public.progress_logs (
      id uuid primary key default gen_random_uuid(),
      task_id %s not null references public.tasks(id) on delete cascade,
      user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
      log_date date not null default ((now() at time zone 'Asia/Ho_Chi_Minh')::date),
      qty integer not null default 0 check (qty >= 0),
      note text,
      tags text[] not null default '{}',
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      unique (task_id, user_id, log_date)
    )$f$, tid);
end $$;
create index if not exists plan_items_plan_idx on public.plan_items (plan_id);
create index if not exists progress_logs_user_date_idx on public.progress_logs (user_id, log_date);
create index if not exists progress_logs_task_idx on public.progress_logs (task_id);

create or replace function public.kpi_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists kpi_progress_logs_touch on public.progress_logs;
create trigger kpi_progress_logs_touch before update on public.progress_logs
  for each row execute function public.kpi_touch_updated_at();

-- YÊU CẦU (KPI2): bật RLS, thu quyền truy cập ẩn danh, policy theo vai trò cho bảng mới. KPI2-MARK:5
alter table public.app_settings enable row level security;
alter table public.holidays enable row level security;
alter table public.plans enable row level security;
alter table public.plan_items enable row level security;
alter table public.progress_logs enable row level security;
revoke all on table public.app_settings, public.holidays, public.plans,
  public.plan_items, public.progress_logs from anon;

drop policy if exists kpi2_settings_read on public.app_settings;
create policy kpi2_settings_read on public.app_settings
  for select to authenticated using (true);
drop policy if exists kpi2_settings_admin on public.app_settings;
create policy kpi2_settings_admin on public.app_settings
  for all to authenticated using (public.kpi_is_admin()) with check (public.kpi_is_admin());

drop policy if exists kpi2_holidays_read on public.holidays;
create policy kpi2_holidays_read on public.holidays
  for select to authenticated using (true);
drop policy if exists kpi2_holidays_admin on public.holidays;
create policy kpi2_holidays_admin on public.holidays
  for all to authenticated using (public.kpi_is_admin()) with check (public.kpi_is_admin());

drop policy if exists kpi2_plans_own on public.plans;
create policy kpi2_plans_own on public.plans
  for all to authenticated
  using (owner_id = auth.uid() or public.kpi_is_admin())
  with check (owner_id = auth.uid() or public.kpi_is_admin());
drop policy if exists kpi2_plans_manager_read on public.plans;
create policy kpi2_plans_manager_read on public.plans
  for select to authenticated using (public.kpi_is_manager());

drop policy if exists kpi2_plan_items_own on public.plan_items;
create policy kpi2_plan_items_own on public.plan_items
  for all to authenticated
  using (exists (select 1 from public.plans p
                 where p.id = plan_id and (p.owner_id = auth.uid() or public.kpi_is_admin())))
  with check (exists (select 1 from public.plans p
                      where p.id = plan_id and (p.owner_id = auth.uid() or public.kpi_is_admin())));
drop policy if exists kpi2_plan_items_manager_read on public.plan_items;
create policy kpi2_plan_items_manager_read on public.plan_items
  for select to authenticated using (public.kpi_is_manager());

drop policy if exists kpi2_logs_read on public.progress_logs;
create policy kpi2_logs_read on public.progress_logs
  for select to authenticated using (user_id = auth.uid() or public.kpi_is_manager());
drop policy if exists kpi2_logs_insert on public.progress_logs;
create policy kpi2_logs_insert on public.progress_logs
  for insert to authenticated
  with check (user_id = auth.uid()
              and exists (select 1 from public.tasks t where t.id = task_id));
drop policy if exists kpi2_logs_update on public.progress_logs;
create policy kpi2_logs_update on public.progress_logs
  for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists kpi2_logs_delete on public.progress_logs;
create policy kpi2_logs_delete on public.progress_logs
  for delete to authenticated using (user_id = auth.uid() or public.kpi_is_admin());

-- YÊU CẦU (KPI2): Realtime cho tasks và progress_logs, giá trị mặc định ngày làm việc. KPI2-MARK:6
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['tasks','progress_logs'] loop
      if not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;
insert into public.app_settings (key, value) values ('work_days', '[1,2,3,4,5]'::jsonb)
  on conflict (key) do nothing;

-- YÊU CẦU (KPI2): hàm kiểm tra hệ thống, chỉ admin gọi được. KPI2-MARK:7
create or replace function public.kpi_hc_item(p_name text, p_ok boolean, p_hint text, p_fix text default null)
returns jsonb language sql immutable as $$
  select jsonb_build_object('name', p_name, 'ok', coalesce(p_ok, false), 'hint', p_hint, 'fix', p_fix)
$$;
revoke all on function public.kpi_hc_item(text, boolean, text, text) from public, anon, authenticated;

create or replace function public.kpi_health_check()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  res jsonb := '[]'::jsonb;
  req text[] := array['profiles','tasks','plans','plan_items','progress_logs','holidays','app_settings'];
  t text;
  miss text[] := '{}';
  norls text[] := '{}';
  opened text[] := '{}';
  norealtime text[] := '{}';
  has_admin boolean;
  has_trigger boolean;
  has_recur boolean;
  admin_default boolean;
begin
  if not public.kpi_is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  foreach t in array req loop
    if to_regclass('public.' || t) is null then miss := miss || t; end if;
  end loop;
  res := res || jsonb_build_array(public.kpi_hc_item(
    'Các bảng bắt buộc đã tồn tại', cardinality(miss) = 0,
    case when cardinality(miss) = 0 then 'Đủ bảng' else 'Thiếu bảng: ' || array_to_string(miss, ', ') end,
    'Chạy supabase/migrations/002_auth_plans.sql trong SQL Editor'));

  foreach t in array req loop
    if to_regclass('public.' || t) is not null then
      if not (select c.relrowsecurity from pg_class c where c.oid = to_regclass('public.' || t)) then
        norls := norls || t;
      end if;
    end if;
  end loop;
  res := res || jsonb_build_array(public.kpi_hc_item(
    'RLS đã bật trên từng bảng', cardinality(norls) = 0,
    case when cardinality(norls) = 0 then 'RLS đã bật' else 'Chưa bật RLS: ' || array_to_string(norls, ', ') end,
    (select string_agg(format('alter table public.%I enable row level security;', x), ' ') from unnest(norls) x)));

  foreach t in array req loop
    if exists (select 1 from pg_policies p
               where p.schemaname = 'public' and p.tablename = t and p.cmd in ('SELECT','ALL')
                 and ('anon' = any(p.roles) or 'public' = any(p.roles))
                 and (p.qual is null or p.qual !~* '(auth\.(uid|role|jwt)|kpi_)')) then
      opened := opened || t;
    end if;
  end loop;
  res := res || jsonb_build_array(public.kpi_hc_item(
    'Truy vấn ẩn danh bị chặn', cardinality(opened) = 0,
    case when cardinality(opened) = 0 then 'Không có policy mở cho người chưa đăng nhập'
         else 'Có policy cho phép người chưa đăng nhập đọc: ' || array_to_string(opened, ', ') end,
    'select tablename, policyname from pg_policies where schemaname = ''public'' and (''anon'' = any(roles) or ''public'' = any(roles));'));

  select exists (select 1 from public.profiles where is_admin and active) into has_admin; -- YÊU CẦU (KPI2): đếm admin theo cờ is_admin. KPI2-MARK:27
  res := res || jsonb_build_array(public.kpi_hc_item(
    'Đã có tài khoản admin', has_admin,
    case when has_admin then 'Đã có admin' else 'Chưa có admin, hãy gọi hàm bootstrap-admin' end,
    'Xem bước "Tạo tài khoản admin" trong docs/KPI2-HUONG-DAN.md'));

  select exists (select 1 from pg_trigger tg join pg_proc p on p.oid = tg.tgfoid
                 where tg.tgrelid = 'auth.users'::regclass and not tg.tgisinternal
                   and (p.proname ilike '%profile%' or p.proname ilike '%new_user%' or p.proname ilike '%handle%'))
    into has_trigger;
  res := res || jsonb_build_array(public.kpi_hc_item(
    'Trigger tạo profile khi có tài khoản mới', has_trigger,
    case when has_trigger then 'Đã có trigger' else 'Không thấy trigger tạo profile trên auth.users' end,
    'Chạy lại supabase/migrations/001 hoặc schema.sql ban đầu (phần trigger tạo profile)'));

  select exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                 where n.nspname = 'public' and (p.proname ilike '%recurr%' or p.proname ilike '%repeat%'))
    into has_recur;
  res := res || jsonb_build_array(public.kpi_hc_item(
    'Hàm sinh việc lặp', has_recur,
    case when has_recur then 'Đã có hàm sinh việc lặp' else 'Không thấy hàm có tên chứa recurr hoặc repeat' end,
    'Chạy lại phần hàm sinh việc lặp trong schema.sql ban đầu; nếu tên hàm khác thì báo để cập nhật phép kiểm'));

  foreach t in array array['tasks','progress_logs'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      norealtime := norealtime || t;
    end if;
  end loop;
  res := res || jsonb_build_array(public.kpi_hc_item(
    'Realtime đã bật cho tasks và progress_logs', cardinality(norealtime) = 0,
    case when cardinality(norealtime) = 0 then 'Đã bật Realtime' else 'Chưa bật Realtime: ' || array_to_string(norealtime, ', ') end,
    (select string_agg(format('alter publication supabase_realtime add table public.%I;', x), ' ') from unnest(norealtime) x)));

  select exists (select 1 from public.profiles where is_admin and active and must_change_password) -- YÊU CẦU (KPI2): admin theo cờ is_admin. KPI2-MARK:26
    into admin_default;
  res := res || jsonb_build_array(public.kpi_hc_item(
    'Admin đã đổi mật khẩu khởi tạo', not admin_default,
    case when admin_default then 'Admin vẫn dùng mật khẩu khởi tạo' else 'Đã đổi mật khẩu' end,
    'Đăng nhập admin và đổi mật khẩu ở trang Tôi'));

  return res;
end $$;
revoke execute on function public.kpi_health_check() from public, anon; -- YÊU CẦU (KPI2): thu hồi đúng quyền execute, khớp test kpi2-server. KPI2-MARK:28
grant execute on function public.kpi_health_check() to authenticated;
