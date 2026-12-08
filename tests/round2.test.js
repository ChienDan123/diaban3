// YÊU CẦU (KPI): kiểm các bản vá đợt 2 KPI-MARK:58
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildAssignRows, weeklyMatrix, buildRecurrence, ensureRecurring } from '../src/lib/planning.js';
import { inviteEmail, listInvites, setMemberRole, insertCatalog, generateRecurring, softDeleteTask } from '../src/lib/data.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('Hôm nay và đăng nhập', () => {
  assert.doesNotMatch(read('src/pages/HomNay.jsx'), /\btoast\b/);
  assert.match(read('src/pages/HomNay.jsx'), /onClick=\{handleUndo\}/);
  assert.match(read('src/pages/DangNhap.jsx'), /onClick=\{signOut\}/);
});

test('file cấu hình và phân quyền', async () => {
  const config = (await import('../tailwind.config.js')).default;
  // YÊU CẦU (KPI2): màu chính xanh lá KPI2-MARK:69
  assert.equal(config.theme.extend.colors.brand[500], '#16A34A');
  assert.match(read('.gitignore'), /\.env\.local/);
  assert.match(read('.env.example'), /VITE_SUPABASE_URL/);
  assert.match(read('supabase/security.sql'), /ít nhất một người quản lý/);
});

test('giao việc, ma trận tuần, lặp lại', async () => {
  const rows = buildAssignRows({ item: { id: 'x', name: 'Báo cáo tuần', base_points: 70 }, memberIds: ['a', 'b'], qty: 2, dueDate: '2026-12-09', managerId: 'm' });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].period_month, '2026-12-01');
  const [line] = weeklyMatrix([{ id: 'a' }], rows, '2026-12');
  assert.deepEqual(line.weeks[1], { done: 0, planned: 2 });
  assert.deepEqual(buildRecurrence({ freq: 'weekly', day: 5 }).weekdays, [5]);
  assert.equal(buildRecurrence({}), null);
  let calls = 0;
  const api = {
    listCatalog: async () => [{ recurrence: {}, status: 'approved' }],
    generateRecurring: async () => { calls += 1; }
  };
  await Promise.all([ensureRecurring(api, 'a', '2026-12'), ensureRecurring(api, 'a', '2026-12')]);
  assert.equal(calls, 1);
});

test('mời, vai trò, không sinh lại việc đã xoá', async () => {
  await assert.rejects(inviteEmail('sai', 'member', 'u-manager'));
  await inviteEmail('gia@vi-du.com', 'member', 'u-manager');
  await inviteEmail('GIA@vi-du.com', 'member', 'u-manager');
  assert.equal((await listInvites()).filter((i) => i.email === 'gia@vi-du.com').length, 1);
  await assert.rejects(setMemberRole('u-manager', 'member'));
  const item = await insertCatalog({ name: 'Kế hoạch tháng', base_points: 50, default_qty: 1, recurrence: { freq: 'monthly', day_of_month: 10 } });
  const [made] = await generateRecurring(item, 'u-1', '2026-12');
  await softDeleteTask(made.id);
  assert.deepEqual(await generateRecurring(item, 'u-1', '2026-12'), []);
});

test('giao diện đã nối đủ', () => {
  assert.match(read('src/pages/Nhom.jsx'), /<AssignForm/);
  assert.doesNotMatch(read('src/pages/Nhom.jsx'), /doAssign/);
  assert.match(read('src/pages/CongViec.jsx'), /softDeleteTask\(t\.id\)/);
  assert.match(read('src/pages/DanhMuc.jsx'), /buildRecurrence\(form\)/);
  assert.match(read('src/pages/Diem.jsx'), /<PrintSheet/);
  assert.match(read('src/index.css'), /A4 landscape/);
});
