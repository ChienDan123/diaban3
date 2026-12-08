// YÊU CẦU (NC): kiểm chặn dữ liệu khi còn phải đổi mật khẩu, khóa tạm gửi lên máy chủ, README không bị cắt NC-MARK:19
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(join(root, p), 'utf8');

function bodyOf(sql, name) {
  const start = sql.indexOf(`create or replace function public.${name}(`);
  assert.ok(start >= 0, `thiếu hàm ${name}`);
  const open = sql.indexOf('$$', start);
  const end = sql.indexOf('$$;', open + 2);
  assert.ok(open > start && end > open, `hàm ${name} không đóng đúng`);
  return sql.slice(start, end);
}

test('SQL: bốn hàm kiểm quyền đều loại tài khoản còn phải đổi mật khẩu', () => {
  const sql = read('supabase/migrations/NC_002_must_change.sql');
  for (const name of ['is_active_user', 'is_admin', 'is_manager', 'can_manage_member']) {
    assert.match(bodyOf(sql, name), /not (me\.|p\.)?must_change_password/, name);
  }
});

test('SQL: báo cáo tiến độ không đổi được created_at, user_id, task_id khi sửa', () => {
  const sql = read('supabase/migrations/NC_002_must_change.sql');
  const body = bodyOf(sql, 'guard_progress_log');
  for (const col of ['created_at', 'user_id', 'task_id']) assert.ok(body.includes(`new.${col} := old.${col}`), col);
  assert.match(sql, /create trigger progress_logs_guard before update on public\.progress_logs/);
});

test('đăng nhập: thất bại và thành công đều báo về máy chủ, có khóa tạm phía giao diện', () => {
  const s = read('src/context/AuthContext.jsx');
  assert.match(s, /sb\.rpc\('login_report_failure'/);
  assert.match(s, /sb\.rpc\('login_report_success'/);
  assert.match(s, /lockStatus\(loadGuard\(\), name\)/);
});

test('README đủ nội dung bắt buộc và không bị cắt', () => {
  const readme = read('README.md');
  for (const word of [
    'VITE_ENABLE_GOOGLE', 'admin-user', 'create-admin.mjs', 'NC_001_upgrade.sql', 'NC_002_must_change.sql',
    'Kiểm tra hệ thống', 'NC_rls_check.sql', 'ADMIN_INITIAL_PASSWORD', 'Allow new users to sign up',
    'login_lookup', 'login_attempts', 'NC-MARK:72'
  ]) {
    assert.ok(readme.includes(word), word);
  }
  assert.doesNotMatch(readme, /service_role/i);
});
