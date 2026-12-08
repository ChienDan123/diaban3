-- YÊU CẦU (KPI): xác nhận nhận việc, việc phát sinh, bảo vệ việc được giao KPI-MARK:26
alter table public.tasks add column if not exists acknowledged_at timestamptz;
alter table public.catalog_items add column if not exists request jsonb;

create or replace function public.guard_assigned_task()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_manager() then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.source = 'assigned' or new.assigned_by is not null then
      raise exception 'Chỉ người quản lý được giao việc';
    end if;
    return new;
  end if;
  if tg_op = 'DELETE' then
    if old.source = 'assigned' then raise exception 'Không được xoá việc được giao'; end if;
    return old;
  end if;
  if old.source = 'assigned' and (
       new.title is distinct from old.title
    or new.base_points is distinct from old.base_points
    or new.planned_qty is distinct from old.planned_qty
    or new.due_date is distinct from old.due_date
    or new.period_month is distinct from old.period_month
    or new.assignee_id is distinct from old.assignee_id
    or new.assigned_by is distinct from old.assigned_by
    or new.source is distinct from old.source
    or new.deleted_at is distinct from old.deleted_at
    or (new.status = 'cancelled' and old.status <> 'cancelled')
  ) then
    raise exception 'Không được thay đổi nội dung việc được giao';
  end if;
  return new;
end $$;

drop trigger if exists tasks_assigned_guard on public.tasks;
create trigger tasks_assigned_guard before insert or update or delete on public.tasks
  for each row execute function public.guard_assigned_task();
