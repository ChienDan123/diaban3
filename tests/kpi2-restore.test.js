// YÊU CẦU (KPI2): chặn ghi đè nhầm bản cũ lên planner, common.ts, 3 Edge Function và hướng dẫn. KPI2-MARK:18
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as planner from '../src/lib/planner.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const fn = (name) => read('supabase/functions/' + name + '/index.ts');
const common = () => read('supabase/functions/_shared/common.ts');
const FENCE = '`'.repeat(3);

test('planner còn đủ hàm xuất mà nơi khác đang gọi', () => {
  for (const k of ['addDays', 'weekStartOf', 'listWorkDays', 'splitEven', 'distributeQuota', 'distributeWeek', 'buildMessage']) {
    assert.equal(typeof planner[k], 'function', 'thiếu ' + k);
  }
});

test('chưa báo cáo hôm nay: kế hoạch 22 ngày cộng đúng chỉ tiêu 100 (không thừa 105)', () => {
  const days = planner.listWorkDays('2026-10-01', '2026-10-31');
  const r = planner.distributeQuota({ target: 100, workDays: days, today: '2026-10-01', doneBefore: 0, doneToday: 0 });
  assert.equal(r.schedule.length, 22);
  assert.equal(r.schedule.reduce((s, x) => s + x.qty, 0), 100);
  assert.deepEqual(r.schedule.slice(0, 12).map((x) => x.qty), Array(12).fill(5));
  assert.deepEqual(r.schedule.slice(12).map((x) => x.qty), Array(10).fill(4));
});

test('báo cáo 10: còn 90, thông báo vượt kèm ngày mai nhẹ hơn', () => {
  const days = planner.listWorkDays('2026-10-01', '2026-10-31');
  const r = planner.distributeQuota({ target: 100, workDays: days, today: '2026-10-01', doneBefore: 0, doneToday: 10 });
  assert.equal(r.remaining, 90);
  assert.equal(r.status, 'ahead');
  assert.ok(planner.buildMessage(r).includes('ngày mai nhẹ hơn'));
});

test('common.ts: sạch khung mã, có roleFields/profileRow, quyền theo is_admin', () => {
  const src = common();
  assert.match(src.split(/\r?\n/)[0], /^\/\/ YÊU CẦU \(KPI2\)/);
  assert.ok(!src.includes(FENCE));
  assert.match(src, /export function roleFields\(/);
  assert.match(src, /export function profileRow\(/);
  assert.match(src, /export function passwordProblem\(/);
  assert.match(src, /is_admin, active, disabled, must_change_password/);
  assert.match(src, /isAdmin: Boolean\(p\.is_admin\)/);
  assert.match(src, /\/\^\[a-z0-9\._\]\{3,30\}\$\//);
});

test('bootstrap-admin và admin-manage-user dùng profileRow/roleFields và is_admin', () => {
  for (const name of ['bootstrap-admin', 'admin-manage-user']) {
    const src = fn(name);
    assert.ok(!src.includes(FENCE), name);
    assert.doesNotMatch(src, /\.eq\("role", "admin"\)|role: "admin"/, name);
  }
  assert.match(fn('bootstrap-admin'), /profileRow\(data\.user\.id, "admin"/);
  assert.match(fn('admin-manage-user'), /profileRow\(data\.user\.id, username, fields, fullName\)/);
  assert.match(fn('admin-manage-user'), /if \(!caller\.isAdmin\) return json\(\{ error: "forbidden" \}, 403\)/);
  assert.doesNotMatch(fn('admin-manage-user'), /caller\.role/);
});

// YÊU CẦU (KPI2): change-username chỉ đổi profiles.username theo thiết kế đã xác nhận (email đăng nhập là mã tài khoản, không đổi). KPI2-MARK:18
test('change-username chỉ đổi profiles.username, đọc new_username, trả message khi lỗi', () => {
  const src = fn('change-username');
  assert.ok(!src.includes(FENCE));
  assert.match(src, /\.update\(\{ username: newName \}\)/);
  assert.match(src, /body\.new_username/);
  assert.ok(!src.includes('updateUserById'));
  assert.match(src, /message:/);
});

test('hướng dẫn: bắt đầu bằng chú thích, đủ Bước 9 và mục bổ sung, không lộ mật khẩu', () => {
  const doc = read('docs/HUONG-DAN-KPI2.md');
  assert.match(doc.split(/\r?\n/)[0], /^<!-- YÊU CẦU \(KPI2\)/);
  assert.ok(!/^`{3}/m.test(doc));
  assert.ok(doc.includes('## Bước 9.'));
  assert.ok(doc.includes('KPI2-MARK:71'));
  assert.ok(!/Admin123/i.test(doc));
});
