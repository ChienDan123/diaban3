-- YÊU CẦU (NC): chặn thật ở phía dữ liệu: còn must_change_password thì chưa đọc/ghi dữ liệu nghiệp vụ NC-MARK:12
-- Chạy SAU NC_001_upgrade.sql. Chạy lại nhiều lần được.
create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and active and not disabled and not must_change_password);
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p
                 where p.id = auth.uid() and p.is_admin and p.active and not p.disabled and not p.must_change_password);
$$;

create or replace function public.is_manager()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p
                 where p.id = auth.uid() and p.active and not p.disabled and not p.must_change_password
                   and (p.role in ('manager', 'lead', 'deputy') or p.is_admin));
$$;

create or replace function public.can_manage_member(p_target uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles me
    where me.id = auth.uid() and me.active and not me.disabled and not me.must_change_password
      and (me.is_admin or (
        me.role in ('manager', 'lead', 'deputy')
        and exists (select 1 from public.profiles t
                    where t.id = p_target and t.team_id is not distinct from me.team_id)))
  );
$$;

-- YÊU CẦU (NC): người báo cáo không tự sửa created_at, user_id, task_id để kéo dài hạn sửa 7 ngày NC-MARK:13
create or replace function public.guard_progress_log()
returns trigger language plpgsql as $$
begin
  new.created_at := old.created_at;
  new.user_id := old.user_id;
  new.task_id := old.task_id;
  return new;
end $$;

drop trigger if exists progress_logs_guard on public.progress_logs;
create trigger progress_logs_guard before update on public.progress_logs
  for each row execute function public.guard_progress_log();
