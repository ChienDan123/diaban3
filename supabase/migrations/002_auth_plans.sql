-- YÊU CẦU (KPI2): migration 002 cho đăng nhập, vai trò, kế hoạch, báo cáo tiến độ. KPI2-MARK:1
-- Chỉ dùng CREATE/ALTER IF NOT EXISTS, không xoá dữ liệu đang có.
begin;

-- YÊU CẦU (KPI2): hồ sơ người dùng: tên đăng nhập, vai trò, đổi mật khẩu lần đầu, khóa tài khoản. KPI2-MARK:2
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade
);
alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists role text not null default 'member';
alter table public.profiles add column if not exists must_change_password boolean not null default false;
alter table public.profiles add column if not exists is_locked boolean not null default false;
create unique index if not exists profiles_username_key on public.profiles (username);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_username_format' and conrelid = 'public.profiles'::regclass) then
    alter table public.profiles
      add constraint profiles_username_format
      check (username is null or username ~ '^[a-z0-9._-]{3,30}$') not valid;
  end if;
end $$;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_role_kpi2' and conrelid = 'public.profiles'::regclass) then
    if (select data_type from information_schema.columns
         where table_schema = 'public' and table_name = 'profiles' and column_name = 'role') = 'text' then
      if exists (select 1 from public.profiles where role is null or role not in ('admin','leader','deputy','member')) then
        raise notice 'Có hồ sơ mang vai trò cũ ngoài 4 vai trò mới: bỏ qua ràng buộc vai trò. Hãy đổi vai trò rồi chạy lại.';
      else
        alter table public.profiles
          add constraint profiles_role_kpi2 check (role in ('admin','leader','deputy','member'));
      end if;
    end if;
  end if;
end $$;

-- YÊU CẦU (KPI2): hàm vai trò dùng trong RLS (tên riêng, không đè hàm cũ). KPI2-MARK:3
create or replace function public.kpi_role()
returns text language sql stable security definer set search_path = public as $$
  select p.role::text from public.profiles p where p.id = auth.uid()
$$;

create or replace function public.kpi_is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.kpi_role() = 'admin', false)
$$;

create or replace function public.kpi_can_assign()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.kpi_role() in ('admin','leader','deputy'), false)
$$;

-- Người không phải admin không tự đổi được vai trò, tên đăng nhập, trạng thái khóa.
create or replace function public.kpi2_profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.kpi_is_admin() then
    if tg_op = 'UPDATE' then
      new.role := old.role;
      new.username := old.username;
      new.is_locked := old.is_locked;
    else
      new.role := 'member';
      new.is_locked := false;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists kpi2_profiles_guard_trg on public.profiles;
create trigger kpi2_profiles_guard_trg
  before insert or update on public.profiles
  for each row execute function public.kpi2_profiles_guard();

-- Trigger tạo profile khi có tài khoản mới: chỉ tạo nếu chưa có trigger nào làm việc này.
create or replace function public.kpi2_handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username)
  values (new.id, nullif(lower(coalesce(new.raw_user_meta_data ->> 'username', '')), ''))
  on conflict (id) do nothing;
  return new;
exception when others then
  return new;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_trigger t join pg_proc p on p.oid = t.tgfoid
    where t.tgrelid = 'auth.users'::regclass and not t.tgisinternal and p.prosrc ilike '%profiles%'
  ) then
    create trigger kpi2_on_auth_user_created
      after insert on auth.users
      for each row execute function public.kpi2_handle_new_user();
  end if;
end $$;

-- YÊU CẦU (KPI2): cột mới cho tasks (chỉ tiêu, đơn vị, ghi đè ngày làm việc). KPI2-MARK:4
do $$
begin
  if to_regclass('public.tasks') is null then
    raise exception 'Chưa có bảng public.tasks: hãy chạy schema.sql của bản KPI trước';
  end if;
end $$;
alter table public.tasks add column if not exists target_qty integer;
alter table public.tasks add column if not exists qty_unit text;
alter table public.tasks add column if not exists work_days_override smallint[];

-- YÊU CẦU (KPI2): bảng progress_logs, kiểu task_id lấy theo kiểu thật của tasks.id. KPI2-MARK:5
do $$
declare
  idtype text;
begin
  select format_type(a.atttypid, a.atttypmod) into idtype
  from pg_attribute a
  where a.attrelid = 'public.tasks'::regclass and a.attname = 'id' and not a.attisdropped;
  if idtype is null then
    raise exception 'Bảng public.tasks không có cột id';
  end if;

  execute format($f$
    create table if not exists public.progress_logs (
      id uuid primary key default gen_random_uuid(),
      task_id %s not null references public.tasks (id) on delete cascade,
      user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
      log_date date not null default current_date,
      qty integer not null default 0 check (qty >= 0),
      note text,
      tags text[] not null default '{}',
      created_at timestamptz not null default now()
    )$f$, idtype);

  execute format($f$
    create table if not exists public.plan_items (
      id uuid primary key default gen_random_uuid(),
      plan_id uuid not null,
      task_id %s references public.tasks (id) on delete set null,
      title text not null,
      target_qty integer not null default 0 check (target_qty >= 0),
      unit text,
      start_date date,
      due_date date,
      note text,
      created_at timestamptz not null default now()
    )$f$, idtype);
end $$;

alter table public.progress_logs add column if not exists note text;
alter table public.progress_logs add column if not exists tags text[] not null default '{}';
alter table public.progress_logs add column if not exists created_at timestamptz not null default now();
create unique index if not exists progress_logs_task_user_day on public.progress_logs (task_id, user_id, log_date);
create index if not exists progress_logs_day_idx on public.progress_logs (log_date);

create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('week','month')),
  period_start date not null,
  period_end date not null,
  title text not null default '',
  created_at timestamptz not null default now()
);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'plan_items_plan_fk' and conrelid = 'public.plan_items'::regclass) then
    alter table public.plan_items
      add constraint plan_items_plan_fk foreign key (plan_id) references public.plans (id) on delete cascade;
  end if;
end $$;

create table if not exists public.holidays (
  day date primary key,
  name text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.app_settings (key, value)
values ('work_days', '{"weekdays":[1,2,3,4,5]}'::jsonb)
on conflict (key) do nothing;

-- YÊU CẦU (KPI2): RLS cho bảng mới, người chưa đăng nhập không đọc/ghi được gì. KPI2-MARK:6
alter table public.profiles enable row level security;
alter table public.plans enable row level security;
alter table public.plan_items enable row level security;
alter table public.progress_logs enable row level security;
alter table public.holidays enable row level security;
alter table public.app_settings enable row level security;

revoke all on table public.plans, public.plan_items, public.progress_logs, public.holidays, public.app_settings from anon;
revoke all on table public.profiles from anon;
grant select, insert, update, delete on table public.plans, public.plan_items, public.progress_logs, public.holidays, public.app_settings to authenticated;
grant select, insert, update, delete on table public.profiles to authenticated;

drop policy if exists profiles_kpi2_select on public.profiles;
create policy profiles_kpi2_select on public.profiles for select to authenticated using (true);
drop policy if exists profiles_kpi2_self_update on public.profiles;
create policy profiles_kpi2_self_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists profiles_kpi2_admin_all on public.profiles;
create policy profiles_kpi2_admin_all on public.profiles for all to authenticated
  using (public.kpi_is_admin()) with check (public.kpi_is_admin());

drop policy if exists plans_kpi2_select on public.plans;
create policy plans_kpi2_select on public.plans for select to authenticated
  using (owner_id = auth.uid() or public.kpi_can_assign());
drop policy if exists plans_kpi2_write on public.plans;
create policy plans_kpi2_write on public.plans for all to authenticated
  using (owner_id = auth.uid() or public.kpi_is_admin())
  with check (owner_id = auth.uid() or public.kpi_is_admin());

drop policy if exists plan_items_kpi2_select on public.plan_items;
create policy plan_items_kpi2_select on public.plan_items for select to authenticated
  using (exists (select 1 from public.plans p where p.id = plan_id and (p.owner_id = auth.uid() or public.kpi_can_assign())));
drop policy if exists plan_items_kpi2_write on public.plan_items;
create policy plan_items_kpi2_write on public.plan_items for all to authenticated
  using (exists (select 1 from public.plans p where p.id = plan_id and (p.owner_id = auth.uid() or public.kpi_is_admin())))
  with check (exists (select 1 from public.plans p where p.id = plan_id and (p.owner_id = auth.uid() or public.kpi_is_admin())));

drop policy if exists progress_logs_kpi2_select on public.progress_logs;
create policy progress_logs_kpi2_select on public.progress_logs for select to authenticated
  using (user_id = auth.uid() or public.kpi_can_assign());
drop policy if exists progress_logs_kpi2_write on public.progress_logs;
create policy progress_logs_kpi2_write on public.progress_logs for all to authenticated
  using (user_id = auth.uid() or public.kpi_is_admin())
  with check (user_id = auth.uid() or public.kpi_is_admin());

drop policy if exists holidays_kpi2_select on public.holidays;
create policy holidays_kpi2_select on public.holidays for select to authenticated using (true);
drop policy if exists holidays_kpi2_admin on public.holidays;
create policy holidays_kpi2_admin on public.holidays for all to authenticated
  using (public.kpi_is_admin()) with check (public.kpi_is_admin());

drop policy if exists app_settings_kpi2_select on public.app_settings;
create policy app_settings_kpi2_select on public.app_settings for select to authenticated using (true);
drop policy if exists app_settings_kpi2_admin on public.app_settings;
create policy app_settings_kpi2_admin on public.app_settings for all to authenticated
  using (public.kpi_is_admin()) with check (public.kpi_is_admin());

-- Realtime cho tasks và progress_logs.
do $$
declare
  t text;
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

-- YÊU CẦU (KPI2): hàm kiểm tra hệ thống, chỉ admin gọi được. KPI2-MARK:7
create or replace function public.kpi_health_check()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v jsonb := '[]'::jsonb;
  req text[] := array['profiles','tasks','plans','plan_items','progress_logs','holidays','app_settings'];
  t text;
  missing text[] := '{}';
  norls text[];
  openpol text[];
  nort text[];
  fixsql text;
  ok_ boolean;
begin
  if not public.kpi_is_admin() then
    raise exception 'Chỉ quản trị mới được kiểm tra hệ thống';
  end if;

  -- 1. Các bảng bắt buộc
  foreach t in array req loop
    if to_regclass('public.' || quote_ident(t)) is null then
      missing := array_append(missing, t);
    end if;
  end loop;
  ok_ := cardinality(missing) = 0;
  v := v || jsonb_build_array(jsonb_build_object(
    'name', 'Các bảng bắt buộc đã tồn tại',
    'ok', ok_,
    'hint', case when ok_ then 'Đủ bảng' else 'Thiếu bảng: ' || array_to_string(missing, ', ') || '. Chạy lại migration 002_auth_plans.sql (và schema.sql nếu thiếu tasks hoặc profiles).' end,
    'fix', case when ok_ then null else 'Chạy lại file supabase/migrations/002_auth_plans.sql trong SQL Editor' end,
    'step', 'chay-migration'));

  -- 2. RLS bật trên mọi bảng trong schema public
  select coalesce(array_agg(c.relname::text order by c.relname), '{}') into norls
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r','p') and not c.relrowsecurity;
  select string_agg(format('alter table public.%I enable row level security;', x), ' ') into fixsql
  from unnest(norls) as x;
  ok_ := cardinality(norls) = 0;
  v := v || jsonb_build_array(jsonb_build_object(
    'name', 'RLS đã bật trên từng bảng',
    'ok', ok_,
    'hint', case when ok_ then 'Mọi bảng đã bật RLS' else 'Chưa bật RLS: ' || array_to_string(norls, ', ') end,
    'fix', fixsql,
    'step', 'chay-migration'));

  -- 3. Truy vấn ẩn danh bị chặn (xét policy áp dụng cho anon/public mà không đòi đăng nhập)
  select coalesce(array_agg(distinct pp.tablename::text), '{}') into openpol
  from pg_policies pp
  where pp.schemaname = 'public'
    and pp.roles && array['anon','public']::name[]
    and coalesce(pp.qual, pp.with_check, 'true') !~* 'auth\.uid\(\)|authenticated|kpi_is_admin|kpi_role|kpi_can_assign';
  ok_ := cardinality(openpol) = 0;
  v := v || jsonb_build_array(jsonb_build_object(
    'name', 'Truy vấn ẩn danh bị chặn',
    'ok', ok_,
    'hint', case when ok_ then 'Không có policy mở cho người chưa đăng nhập' else 'Bảng có policy mở cho ẩn danh: ' || array_to_string(openpol, ', ') || '. Đổi policy thành "to authenticated".' end,
    'fix', case when ok_ then null else 'select tablename, policyname, cmd from pg_policies where schemaname = ''public'' and roles && array[''anon'',''public'']::name[];' end,
    'step', 'chay-migration'));

  -- 4. Đã có tài khoản admin
  ok_ := exists (select 1 from public.profiles where role::text = 'admin');
  v := v || jsonb_build_array(jsonb_build_object(
    'name', 'Đã có tài khoản admin',
    'ok', ok_,
    'hint', case when ok_ then 'Đã có admin' else 'Chưa có admin: đặt Secret rồi gọi hàm bootstrap-admin.' end,
    'fix', null,
    'step', 'goi-bootstrap'));

  -- 5. Trigger tạo profile
  ok_ := exists (
    select 1 from pg_trigger tg join pg_proc p on p.oid = tg.tgfoid
    where tg.tgrelid = 'auth.users'::regclass and not tg.tgisinternal and p.prosrc ilike '%profiles%');
  v := v || jsonb_build_array(jsonb_build_object(
    'name', 'Trigger tạo profile khi có tài khoản mới',
    'ok', ok_,
    'hint', case when ok_ then 'Đã có trigger' else 'Chưa có trigger tạo profile.' end,
    'fix', case when ok_ then null else 'Chạy lại file supabase/migrations/002_auth_plans.sql trong SQL Editor' end,
    'step', 'chay-migration'));

  -- 6. Hàm sinh việc lặp
  ok_ := exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname ~* '(recur|repeat|lap_lai|viec_lap)');
  v := v || jsonb_build_array(jsonb_build_object(
    'name', 'Hàm sinh việc lặp',
    'ok', ok_,
    'hint', case when ok_ then 'Đã có hàm' else 'Chưa thấy hàm sinh việc lặp trong cơ sở dữ liệu. Gửi supabase/schema.sql để bổ sung.' end,
    'fix', null,
    'step', 'chay-migration'));

  -- 7. Realtime cho tasks và progress_logs
  select coalesce(array_agg(x), '{}') into nort
  from unnest(array['tasks','progress_logs']) as x
  where not exists (select 1 from pg_publication_tables pt
                     where pt.pubname = 'supabase_realtime' and pt.schemaname = 'public' and pt.tablename = x);
  select string_agg(format('alter publication supabase_realtime add table public.%I;', x), ' ') into fixsql
  from unnest(nort) as x;
  ok_ := cardinality(nort) = 0;
  v := v || jsonb_build_array(jsonb_build_object(
    'name', 'Realtime đã bật cho tasks và progress_logs',
    'ok', ok_,
    'hint', case when ok_ then 'Realtime đã bật' else 'Chưa bật Realtime cho: ' || array_to_string(nort, ', ') end,
    'fix', fixsql,
    'step', 'chay-migration'));

  -- 8. Admin chưa đổi mật khẩu khởi tạo
  ok_ := not exists (select 1 from public.profiles where role::text = 'admin' and must_change_password);
  v := v || jsonb_build_array(jsonb_build_object(
    'name', 'Admin đã đổi mật khẩu khởi tạo',
    'ok', ok_,
    'hint', case when ok_ then 'Không có admin nào còn mật khẩu khởi tạo' else 'Có admin chưa đổi mật khẩu khởi tạo: đăng nhập và đổi ngay.' end,
    'fix', null,
    'step', 'goi-bootstrap'));

  return v;
end $$;

revoke all on function public.kpi_health_check() from public, anon;
grant execute on function public.kpi_health_check() to authenticated;

commit;
