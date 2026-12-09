// YÊU CẦU (KPI2): Edge Function khớp CSDL, khóa đăng nhập, báo cáo kiểm tra. KPI2-MARK:2
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { noticeFailure, lockStatus } from '../src/lib/loginGuard.js';
import { buildReport, reportText } from '../src/lib/syscheck.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const fn = (name) => read(`supabase/functions/${name}/index.ts`);

test('common.ts sạch chữ thừa', () => {
  const src = read('supabase/functions/_shared/common.ts');
  assert.match(src.split(/\r?\n/)[0], /^\/\/ YÊU CẦU \(KPI2\)/);
  assert.ok(!src.includes('`'.repeat(3)));
});

test('Edge Function dùng is_admin và ghi đủ email', () => {
  for (const name of ['bootstrap-admin', 'admin-manage-user']) {
    assert.doesNotMatch(fn(name), /\.eq\("role", "admin"\)|role === "admin"|role: "admin"/, name);
    // YÊU CẦU (KPI2): khớp thiết kế đã xác nhận: cờ is_admin, email app.invalid, đổi tên chỉ đổi profiles.username. KPI2-MARK:27
    assert.match(fn(name), /is_admin/, name);
    assert.match(fn(name), /makeAppEmail\(/, name);
  }
  assert.match(read('supabase/functions/_shared/common.ts'), /export const makeAppEmail/);
  assert.match(fn('change-username'), /\.update\(\{ username: newName \}\)/);
  assert.doesNotMatch(fn('change-username'), /updateUserById/);
});

test('khóa đủ 5 phút từ lần sai thứ 5, hết khóa thì đếm lại', () => {
  let state = {};
  for (const t of [0, 60000, 120000, 180000, 294000]) state = noticeFailure(state, 'thu', t);
  assert.equal(lockStatus(state, 'thu', 295000).locked, true);
  assert.equal(lockStatus(state, 'thu', 294000 + 240000).locked, true);
  assert.equal(lockStatus(state, 'thu', 294000 + 300001).locked, false);
  state = noticeFailure(state, 'thu', 294000 + 300002);
  assert.equal(lockStatus(state, 'thu', 294000 + 300003).locked, false);
});

test('báo cáo có lệnh sửa và mục từ kpi_health_check', () => {
  const rows = buildReport({
    pings: [{ name: 'change-username', ok: false }],
    health: [{ name: 'Mục thử', ok: false, hint: 'Gợi ý', sql: 'select 1;' }]
  });
  assert.equal(rows.find((r) => /change-username/.test(r.label)).cmd, 'supabase functions deploy change-username');
  assert.equal(rows.find((r) => r.label === 'Mục thử').sql, 'select 1;');
  assert.match(reportText(rows), /✗ Mục thử/);
});

test('kpi_health_check chỉ cho quản trị viên', () => {
  const sql = read('supabase/migrations/002_auth_plans.sql');
  // YÊU CẦU (KPI2): hàm kiểm tra dùng kpi_is_admin() như các policy cùng migration. KPI2-MARK:28
  assert.match(sql, /if not public\.kpi_is_admin\(\) then/);
  assert.match(sql, /revoke execute on function public\.kpi_health_check\(\) from public, anon/);
});
