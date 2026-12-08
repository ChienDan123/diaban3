// YÊU CẦU (KPI): tạo file còn thiếu và kiểm các bản vá đợt 4 KPI-MARK:74
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { ensureProjectFiles } from '../scripts/make-config.js';
import { applyHidden } from '../src/lib/data.js';
import { canEditItem, toForm } from '../src/lib/catalogForm.js';
import { reviewList, reviewPatch } from '../src/lib/review.js';
import { buildPrintRows } from '../src/lib/exporters.js';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const read = (p) => readFileSync(resolve(root, p), 'utf8');

test('file cấu hình và biểu tượng', () => {
  ensureProjectFiles(root);
  assert.match(read('.gitignore'), /\.env\.local/);
  assert.match(read('.env.example'), /VITE_SUPABASE_ANON_KEY/);
  const png = readFileSync(resolve(root, 'public/icon-512.png'));
  assert.equal(png.readUInt32BE(16), 512);
  assert.match(read('vite.config.js'), /icon-192\.png/);
});

test('ẩn mục, quyền sửa, nạp biểu mẫu', () => {
  assert.equal(applyHidden([{ id: 'x' }], [{ catalog_item_id: 'x', hidden: true }])[0].hidden, true);
  assert.equal(canEditItem({ scope: 'shared' }, 'a', false), false);
  assert.equal(canEditItem({ scope: 'personal', owner_id: 'a' }, 'a', false), true);
  assert.equal(toForm({ name: 'Báo cáo tuần', recurrence: { freq: 'weekly', weekdays: [5] } }).day, 5);
});

test('rà soát và bảng in', () => {
  const base = { assignee_id: 'a', status: 'planned', period_month: '2026-12-01' };
  const list = reviewList([
    { ...base, id: '1', due_date: '2026-12-20' },
    { ...base, id: '2', due_date: '2026-11-30', period_month: '2026-11-01' }
  ], 'a', '2026-12-08');
  assert.deepEqual(list.map((t) => [t.id, t.late]), [['2', true], ['1', false]]);
  assert.deepEqual(reviewPatch({ rework_count: 0 }, 'rework_count', -1), { rework_count: 0 });
  const pointsOf = () => ({ assigned: 0, quantity: 0, quality: 0, progress: 0 });
  const [row] = buildPrintRows([{ done_qty: 3, late_qty: 1, reminder_count: 2 }], { pointsOf }).rows;
  assert.equal(row[11], 2);
  assert.equal(row[12], 'Chậm 1; nhắc 2');
});

test('mã nguồn đã nối đủ', () => {
  assert.match(read('src/lib/data.js'), /return applyHidden\(data/);
  assert.match(read('src/pages/ThemNhanh.jsx'), /c\.status === 'approved'/);
  assert.match(read('src/pages/DanhMuc.jsx'), /isManager && tab === 'shared' \? 'shared'/);
  assert.match(read('src/pages/DanhMuc.jsx'), /catalogGroup\(item\.base_points\)/);
  assert.match(read('src/pages/CongViec.jsx'), /onClick=\{runUndo\}/);
  assert.match(read('src/pages/Nhom.jsx'), /<ReviewPanel/);
});
