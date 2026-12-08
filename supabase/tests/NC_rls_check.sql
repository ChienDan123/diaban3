-- YÊU CẦU (NC): kiểm tay RLS: thành viên không thấy dữ liệu của người khác, anon không đọc được gì NC-MARK:61
-- Chạy từng khối trong SQL Editor. Thay <uuid-a> bằng id một thành viên thường, <uuid-t> bằng id tổ trưởng, <uuid-b> bằng id thành viên của tổ khác.
-- Mỗi khối tự rollback nên không để lại dữ liệu.

-- Khối 1: thành viên thường. Kỳ vọng: cột thứ nhất = 1, các cột còn lại = 0, is_admin = false.
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', '<uuid-a>', 'role', 'authenticated')::text, true);
select
  (select count(*) from public.profiles) as thay_ho_so,
  (select count(*) from public.tasks where assignee_id <> '<uuid-a>') as viec_nguoi_khac,
  (select count(*) from public.progress_logs where user_id <> '<uuid-a>') as bao_cao_nguoi_khac,
  (select count(*) from public.plans where owner_id <> '<uuid-a>') as ke_hoach_nguoi_khac,
  public.is_admin() as la_admin;
rollback;

-- Khối 2: tổ trưởng. Kỳ vọng: thay_viec_to_khac = 0 (chỉ thấy việc của tổ mình).
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', '<uuid-t>', 'role', 'authenticated')::text, true);
select (select count(*) from public.tasks where assignee_id = '<uuid-b>') as thay_viec_to_khac;
rollback;

-- Khối 3: anon. Kỳ vọng: lỗi "permission denied" ở cả hai câu lệnh.
begin;
set local role anon;
select count(*) from public.profiles;
rollback;
begin;
set local role anon;
select count(*) from public.tasks;
rollback;

-- Khối 4: anon chỉ gọi được hàm đăng nhập. Kỳ vọng: trả về null (tên không tồn tại), không lỗi quyền.
begin;
set local role anon;
select public.login_lookup('ten-khong-ton-tai');
rollback;
