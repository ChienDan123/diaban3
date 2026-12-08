-- YÊU CẦU (KPI): siết quyền, đồng bộ lời mời, sinh việc lặp KPI-MARK:25

create or replace function public.is_manager()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'manager' and active);
$$;

create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active);
$$;

create or replace function public.guard_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_manager()
     and (new.role is distinct from old.role or new.active is distinct from old.active
          or new.email is distinct from old.email) then
    raise exception 'Không có quyền đổi vai trò hoặc trạng thái';
  end if;
  if old.role = 'manager' and old.active and (new.role <> 'manager' or not new.active)
     and not exists (select 1 from public.profiles where id <> old.id and role = 'manager' and active) then
    raise exception 'Nhóm phải còn ít nhất một người quản lý';
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile();

create or replace function public.guard_catalog_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_manager() and new.status is distinct from old.status then
    raise exception 'Chỉ người quản lý được duyệt danh mục';
  end if;
  return new;
end $$;
drop trigger if exists catalog_status_guard on public.catalog_items;
create trigger catalog_status_guard before update on public.catalog_items
  for each row execute function public.guard_catalog_status();

create or replace function public.normalize_invite()
returns trigger language plpgsql as $$
begin
  new.email := lower(trim(new.email));
  return new;
end $$;
drop trigger if exists invites_normalize on public.invites;
create trigger invites_normalize before insert or update on public.invites
  for each row execute function public.normalize_invite();

create or replace function public.sync_invite()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    update public.profiles set active = false
      where lower(email) = lower(old.email) and id is distinct from auth.uid();
    return old;
  end if;
  update public.profiles set active = true, role = new.role where lower(email) = new.email;
  return new;
end $$;
drop trigger if exists invites_sync on public.invites;
create trigger invites_sync after insert or update or delete on public.invites
  for each row execute function public.sync_invite();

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
    insert into public.profiles (id, email, full_name, role, avatar_url, active)
    values (new.id, v_email, v_name, 'manager', new.raw_user_meta_data->>'avatar_url', true)
    on conflict (id) do nothing;
    insert into public.invites (email, role) values (v_email, 'manager') on conflict (email) do nothing;
    return new;
  end if;
  select * into v_inv from public.invites where email = v_email;
  insert into public.profiles (id, email, full_name, role, avatar_url, active)
  values (new.id, v_email, v_name, coalesce(v_inv.role, 'member'),
          new.raw_user_meta_data->>'avatar_url', v_inv.id is not null)
  on conflict (id) do nothing;
  return new;
end $$;

drop policy if exists profiles_manager_all on public.profiles;
create policy profiles_manager_all on public.profiles for all
  using (public.is_manager()) with check (public.is_manager());
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select using (id = auth.uid() or public.is_manager());
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update using (id = auth.uid() or public.is_manager());

drop policy if exists invites_manager on public.invites;
create policy invites_manager on public.invites for all
  using (public.is_manager()) with check (public.is_manager());

drop policy if exists catalog_read on public.catalog_items;
create policy catalog_read on public.catalog_items for select using (
  public.is_manager()
  or (public.is_active_user() and (owner_id = auth.uid() or (scope = 'shared' and status = 'approved')))
);
drop policy if exists catalog_manager_write on public.catalog_items;
create policy catalog_manager_write on public.catalog_items for all
  using (public.is_manager()) with check (public.is_manager());
drop policy if exists catalog_personal_self on public.catalog_items;
create policy catalog_personal_self on public.catalog_items for all
  using (scope = 'personal' and owner_id = auth.uid() and public.is_active_user())
  with check (scope = 'personal' and owner_id = auth.uid() and public.is_active_user());

drop policy if exists member_catalog_own on public.member_catalog;
create policy member_catalog_own on public.member_catalog for all
  using ((member_id = auth.uid() and public.is_active_user()) or public.is_manager())
  with check ((member_id = auth.uid() and public.is_active_user()) or public.is_manager());

drop policy if exists tasks_own on public.tasks;
create policy tasks_own on public.tasks for all
  using ((assignee_id = auth.uid() and public.is_active_user()) or public.is_manager())
  with check ((assignee_id = auth.uid() and public.is_active_user()) or public.is_manager());

drop policy if exists events_read on public.task_events;
create policy events_read on public.task_events for select using (
  public.is_manager()
  or exists (select 1 from public.tasks t where t.id = task_id and t.assignee_id = auth.uid())
);
drop policy if exists events_insert on public.task_events;
create policy events_insert on public.task_events for insert with check (
  actor_id = auth.uid() and (public.is_manager()
  or exists (select 1 from public.tasks t where t.id = task_id and t.assignee_id = auth.uid()))
);

drop policy if exists period_scores_read on public.period_scores;
create policy period_scores_read on public.period_scores for select
  using ((member_id = auth.uid() and public.is_active_user()) or public.is_manager());
drop policy if exists period_scores_write on public.period_scores;
create policy period_scores_write on public.period_scores for all
  using (public.is_manager()) with check (public.is_manager());

drop policy if exists group_settings_read on public.group_settings;
create policy group_settings_read on public.group_settings for select using (public.is_active_user());
drop policy if exists group_settings_write on public.group_settings;
create policy group_settings_write on public.group_settings for all
  using (public.is_manager()) with check (public.is_manager());

drop function if exists public.generate_recurring_monthly(uuid, uuid, date, date);

create or replace function public.generate_recurring_tasks(p_assignee uuid, p_month date)
returns int language plpgsql security invoker set search_path = public as $$
declare
  v_start date := date_trunc('month', p_month)::date;
  v_end date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date;
  v_item public.catalog_items;
  v_day date;
  v_step int;
  v_match boolean;
  v_count int := 0;
begin
  for v_item in
    select * from public.catalog_items
    where scope = 'personal' and owner_id = p_assignee and active
      and status = 'approved' and recurrence is not null
  loop
    v_step := greatest(1, coalesce((v_item.recurrence->>'interval')::int, 1));
    for v_day in select g::date from generate_series(v_start, v_end, interval '1 day') g loop
      v_match := case v_item.recurrence->>'freq'
        when 'daily' then (v_day - v_start) % v_step = 0
        when 'weekly' then
          (case when jsonb_array_length(coalesce(v_item.recurrence->'weekdays', '[]'::jsonb)) > 0
             then (v_item.recurrence->'weekdays') @> to_jsonb(extract(isodow from v_day)::int)
             else extract(isodow from v_day) = extract(isodow from v_start) end)
          and ((v_day - date_trunc('week', v_start)::date) / 7) % v_step = 0
        when 'monthly' then extract(day from v_day) =
          least(coalesce((v_item.recurrence->>'day_of_month')::int, 1), extract(day from v_end)::int)
        else false
      end;
      if v_match and not exists (
        select 1 from public.tasks
        where template_id = v_item.id and assignee_id = p_assignee and due_date = v_day
      ) then
        insert into public.tasks (catalog_item_id, title, product_label, base_points, planned_qty,
          assignee_id, created_by, period_month, due_date, source, template_id)
        values (v_item.id, v_item.name, v_item.product_label, v_item.base_points, v_item.default_qty,
          p_assignee, p_assignee, v_start, v_day, 'recurring', v_item.id);
        v_count := v_count + 1;
      end if;
    end loop;
  end loop;
  return v_count;
end $$;
