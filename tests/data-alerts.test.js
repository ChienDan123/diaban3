// YÊU CẦU (KPI): test hàm đếm cảnh báo và xác nhận helpers thùng rác có trong data.js KPI-MARK:52b
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { countAlertsFromList } from '../src/lib/data.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const dataPath = resolve(root, 'src/lib/data.js');

const mk = (o = {}) => ({
  id: 't', status: 'planned', due_date: '2026-12-10', deleted_at: null, ...o
});

test('countAlertsFromList: phân loại quá hạn và sắp hạn', () => {
  const today = '2026-12-07';
  const soon = '2026-12-09';
  const tasks = [
    mk({ id: 'a', due_date: '2026-12-05' }), // quá hạn
    mk({ id: 'b', due_date: '2026-12-06' }), // quá hạn
    mk({ id: 'c', due_date: '2026-12-07' }), // hôm nay = sắp
    mk({ id: 'd', due_date: '2026-12-09' }), // sắp
    mk({ id: 'e', due_date: '2026-12-15' }), // xa, không tính
    mk({ id: 'f', due_date: '2026-12-05', status: 'done' }), // đã xong, bỏ
    mk({ id: 'g', due_date: '2026-12-05', status: 'cancelled' }), // đã hủy, bỏ
    mk({ id: 'h', due_date: '2026-12-05', deleted_at: '2026-12-04' }) // đã xóa, bỏ
  ];
  const r = countAlertsFromList(tasks, today, soon);
  assert.equal(r.over, 2);
  assert.equal(r.soon, 2);
  assert.equal(r.total, 4);
});

test('countAlertsFromList: việc thiếu due_date hoặc danh sách rỗng không lỗi', () => {
  assert.deepEqual(countAlertsFromList([], '2026-12-07', '2026-12-09'), { over: 0, soon: 0, total: 0 });
  assert.deepEqual(countAlertsFromList(null, '2026-12-07', '2026-12-09'), { over: 0, soon: 0, total: 0 });
  const r = countAlertsFromList([mk({ due_date: null })], '2026-12-07', '2026-12-09');
  assert.equal(r.total, 0);
});

test('data.js xuất đủ hàm cảnh báo và thùng rác', () => {
  assert.ok(existsSync(dataPath), 'Không thấy src/lib/data.js');
  const src = readFileSync(dataPath, 'utf8');
  assert.match(src, /export async function getTaskAlerts\s*\(/);
  assert.match(src, /export function countAlertsFromList\s*\(/);
  assert.match(src, /export async function softDeleteTask\s*\(/);
  assert.match(src, /export async function restoreTask\s*\(/);
  assert.match(src, /export async function listDeletedTasks\s*\(/);
});

test('thùng rác giới hạn 30 ngày trong listDeletedTasks', () => {
  const src = readFileSync(dataPath, 'utf8');
  assert.match(src, /30 \* 24 \* 60 \* 60 \* 1000/);
});
