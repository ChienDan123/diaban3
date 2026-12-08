// YÊU CẦU (KPI): kiểm các bản vá đợt 3 KPI-MARK:74
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildEditPatch, weekOfMonth, needsAck, statusLabel } from '../src/lib/taskView.js';
import { summaryText, shouldNotify } from '../src/lib/notify.js';
import { monthsOf, rangeScores } from '../src/lib/report.js';
import { insertCatalog, decideCatalog, listTasks, setLateMode, getLateMode } from '../src/lib/data.js';
import { findBlockers } from '../scripts/clean-old.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('sửa việc, tuần, xác nhận nhận việc', () => {
  const task = { title: 'Báo cáo tuần', done_qty: 2, late_qty: 1, planned_qty: 3, status: 'in_progress', source: 'self' };
  const form = { title: 'Báo cáo tuần', planned_qty: 2, due_date: '2027-01-05', note: '', quality_level: 'exceed' };
  const patch = buildEditPatch(task, form, false);
  assert.deepEqual([patch.status, patch.period_month, patch.on_time_qty], ['done', '2027-01-01', 1]);
  assert.deepEqual(Object.keys(buildEditPatch(task, form, true)), ['note', 'quality_level']);
  assert.equal(weekOfMonth('2026-12-29'), 5);
  assert.equal(needsAck({ source: 'assigned', status: 'planned' }), true);
  assert.equal(statusLabel('planned'), 'Chưa bắt đầu');
});

test('việc phát sinh được duyệt giữ hạn và số lượng', async () => {
  const item = await insertCatalog({
    scope: 'personal', owner_id: 'u-1', name: 'Việc thử', base_points: 50, status: 'pending', active: true,
    request: { due_date: '2026-12-20', qty: 3, note: '' }
  });
  await decideCatalog(item.id, 'approved');
  await decideCatalog(item.id, 'approved');
  const made = (await listTasks({ assigneeId: 'u-1' })).filter((t) => t.catalog_item_id === item.id);
  assert.equal(made.length, 1);
  assert.deepEqual([made[0].planned_qty, made[0].due_date], [3, '2026-12-20']);
});

test('tóm tắt, quy ước chậm, điểm quý', async () => {
  assert.match(summaryText({ overdue: 2 }), /Quá hạn: 2/);
  assert.equal(shouldNotify('2026-12-07', '2026-12-07', 3), false);
  await setLateMode('zero');
  assert.equal(await getLateMode(), 'zero');
  assert.deepEqual(monthsOf('2026-12', 'quarter'), ['2026-10', '2026-11', '2026-12']);
  const month = (m, done) => ({
    month: m, scores: [],
    tasks: [{ assignee_id: 'a', base_points: 10, planned_qty: 1, done_qty: done, status: 'planned', period_month: `${m}-01` }]
  });
  const [row] = rangeScores([{ id: 'a', role: 'member' }], [month('2026-10', 1), month('2026-11', 0)]);
  assert.deepEqual([row.months, row.kpi, row.total], [2, 50, 65]);
});

test('mã nguồn đã nối đủ', () => {
  const tasks = read('src/pages/CongViec.jsx');
  assert.match(tasks, /<EditTask/);
  assert.doesNotMatch(tasks, />\{t\.status\}</);
  assert.match(read('src/pages/HomNay.jsx'), /<DailyBrief/);
  assert.match(read('src/pages/ThemNhanh.jsx'), /request: \{ due_date: dueDate/);
  assert.match(read('src/pages/Diem.jsx'), /<RangeReport/);
  assert.match(read('src/pages/Diem.jsx'), /tự đánh giá/);
  assert.match(read('src/pages/Nhom.jsx'), /subscribeTasks/);
  assert.match(read('supabase/upgrade.sql'), /guard_assigned_task/);
  assert.deepEqual(findBlockers(fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '')), []);
});
