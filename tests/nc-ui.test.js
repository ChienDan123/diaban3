// YÊU CẦU (NC): kiểm mã nguồn giao diện đã nối đủ (cổng, đăng nhập, Hôm nay, Công việc, giao việc, quản trị, README) NC-MARK:29
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(join(root, p), 'utf8');

test('cổng đăng nhập: main.jsx chặn theo trạng thái và có route mới', () => {
  const s = read('src/main.jsx');
  assert.match(s, /gateState\(\{ loading, profile \}\)/);
  assert.match(s, /state === 'login'\) return <DangNhap \/>/);
  assert.match(s, /state === 'change_password'\) return <DoiMatKhau \/>/);
  for (const p of ['quan-tri', 'ke-hoach', 'thong-ke', 'tai-khoan']) assert.ok(s.includes(`path="${p}"`), p);
});

test('AuthContext: đăng nhập tên đăng nhập, đổi mật khẩu, dọn dữ liệu khi đăng xuất', () => {
  const s = read('src/context/AuthContext.jsx');
  assert.match(s, /sb\.rpc\('login_lookup'/);
  assert.match(s, /signInWithPassword\(\{ email, password \}\)/);
  // YÊU CẦU (KPI2): câu báo lỗi mới KPI2-MARK:36
  assert.match(s, /Tên đăng nhập hoặc mật khẩu không đúng/);
  assert.match(s, /await wipeLocalData\(\)/);
  assert.doesNotMatch(s, /caches\.delete\('du-lieu-da-tai'\)/);
  assert.match(s, /changePassword/);
  assert.match(read('src/lib/access.js'), /row\.disabled !== true/);
});

test('trang đăng nhập: biểu mẫu mới, Google ẩn theo cờ', () => {
  const s = read('src/pages/DangNhap.jsx');
  // YÊU CẦU (KPI2): DangNhap truyền hàm đăng nhập thật cho biểu mẫu qua onSubmit. KPI2-MARK:35
  assert.match(s, /<LoginForm onSubmit=\{onSubmit\} \/>/);
  assert.match(s, /VITE_ENABLE_GOOGLE === 'true'/);
  assert.match(s, /\{GOOGLE_ON \? \(/);
  assert.match(s, /onClick=\{signInGoogle\}/);
});

test('service worker không cache phản hồi API', () => {
  const s = read('vite.config.js');
  assert.match(s, /handler: 'NetworkOnly'/);
  assert.doesNotMatch(s, /NetworkFirst/);
});

test('Hôm nay và Công việc báo cáo qua progress_logs', () => {
  const home = read('src/pages/HomNay.jsx');
  assert.match(home, /<TodayPlan /);
  assert.match(home, /addProgress\(\{ task: t, userId: profile\.id/);
  assert.match(home, /removeProgress\(logId\)/);
  const work = read('src/pages/CongViec.jsx');
  const fn = work.match(/const markDone = async \(t\) => \{[\s\S]*?\n  \};/)[0];
  assert.match(fn, /addProgress\(/);
  assert.match(fn, /removeProgress\(/);
  assert.doesNotMatch(fn, /completePatch\(t\)/);
  assert.doesNotMatch(fn, /updateTask\(/);
});

test('giao việc tự tạo kế hoạch, điều hướng và quyền', () => {
  assert.match(read('src/components/AssignForm.jsx'), /attachTasksToPlans\(made, catalog\)/);
  const layout = read('src/components/Layout.jsx');
  for (const p of ['/ke-hoach', '/thong-ke', '/quan-tri']) assert.ok(layout.includes(p), p);
  assert.match(layout, /canSee\(i, profile\)/);
  const roles = read('src/lib/roles.js');
  assert.match(roles, /MANAGER_ROLES = \['manager', 'lead', 'deputy'\]/);
  assert.match(roles, /person\.disabled !== true/);
});

test('mọi ô nhập chữ mới có kiểm nội dung nhạy cảm', () => {
  for (const f of ['src/components/TodayPlan.jsx', 'src/pages/KeHoach.jsx', 'src/pages/ThongKe.jsx', 'src/pages/QuanTri.jsx']) {
    assert.match(read(f), /validateFields\(/, f);
  }
  assert.match(read('src/components/TodayPlan.jsx'), /Chỉ nhập nội dung không mật/);
  assert.match(read('src/pages/KeHoach.jsx'), /Chỉ nhập nội dung không mật/);
});

test('trang Quản trị gọi Edge Function và có Kiểm tra hệ thống', () => {
  const s = read('src/pages/QuanTri.jsx');
  for (const a of ["'create'", "'reset_password'", "'set_disabled'", "'delete'", "'rename'", "'update_profile'"]) assert.ok(s.includes(`callAdmin(${a}`), a);
  assert.match(s, /runSystemCheck\(\)/);
  assert.match(s, /Sao chép báo cáo/);
  assert.match(s, /Sao chép SQL/);
  assert.doesNotMatch(s, /service_role/i);
  assert.match(read('src/pages/ThongKe.jsx'), /import\('xlsx'\)/);
});

test('tệp SQL kiểm RLS và README đã cập nhật', () => {
  assert.ok(existsSync(join(root, 'supabase/tests/NC_rls_check.sql')));
  assert.match(read('supabase/tests/NC_rls_check.sql'), /set local role anon/);
  const readme = read('README.md');
  for (const word of ['VITE_ENABLE_GOOGLE', 'admin-user', 'create-admin.mjs', 'NC_001_upgrade.sql', 'Kiểm tra hệ thống', 'NC_rls_check.sql']) {
    assert.ok(readme.includes(word), word);
  }
  assert.doesNotMatch(readme, /service_role/i);
});
