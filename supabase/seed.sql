-- YÊU CẦU (KPI): dữ liệu mẫu văn phòng chung, không chứa thông tin cá nhân KPI-MARK:22
-- Chạy SAU schema.sql. Chỉ để thử; có thể bỏ qua trên môi trường thật.
-- Người đăng nhập đầu tiên vẫn trở thành manager theo trigger trong schema.sql.

-- Một lời mời mẫu cho quản lý thứ hai (đổi email trước khi dùng thật).
insert into public.invites (email, role)
values ('moi.mot@vi-du.com', 'member')
on conflict (email) do nothing;

-- Danh mục dùng chung mẫu (không chứa thông tin cá nhân).
insert into public.catalog_items (scope, owner_id, name, product_label, base_points, unit_label, recurrence, default_qty, active, status)
values
  ('shared', null, 'Báo cáo tuần', 'Báo cáo', 70, 'báo cáo',
    '{"freq":"weekly","interval":1,"weekdays":[5]}'::jsonb, 1, true, 'approved'),
  ('shared', null, 'Kế hoạch tháng', 'Kế hoạch', 80, 'bản',
    '{"freq":"monthly","interval":1,"day_of_month":25}'::jsonb, 1, true, 'approved'),
  ('shared', null, 'Hồ sơ đề xuất', 'Hồ sơ', 50, 'hồ sơ',
    null, 1, true, 'approved'),
  ('shared', null, 'Tổng hợp số liệu', 'Bảng số liệu', 60, 'bảng',
    '{"freq":"weekly","interval":1,"weekdays":[4]}'::jsonb, 1, true, 'approved'),
  ('shared', null, 'Rà soát văn bản đến', 'Danh mục rà soát', 40, 'danh mục',
    null, 1, true, 'approved')
on conflict do nothing;
