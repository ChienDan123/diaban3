// YÊU CẦU (KPI2): lịch riêng từng việc, tiêu đề kế hoạch, nhãn nhanh; dữ liệu GIẢ. KPI2-MARK:57
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { scheduleForTask, quickTags, addTag } from '../src/lib/progress.js';
import { listCatalog, listTasks } from '../src/lib/data.js';
import { addPlanEntry, copyPreviousPlan, setPlanTitle, findPlan, ensurePlan, listPlanItems } from '../src/lib/ncdata.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('ngày bắt đầu và ngày làm việc riêng đổi cách chia', () => {
  const task = { id: 't', planned_qty: 10, done_qty: 0, due_date: '2026-12-11', created_at: '2026-12-01T03:00:00Z', start_date: '2026-12-07' };
  assert.equal(scheduleForTask(task, [], '2026-12-07').todayTarget, 2);
  assert.equal(scheduleForTask({ ...task, workdays: [1, 3, 5] }, [], '2026-12-07').todayTarget, 4);
  assert.equal(scheduleForTask(task, [], '2026-12-02').todayTarget, 0);
  assert.equal(scheduleForTask({ ...task, done_qty: 3 }, [], '2026-12-02').leftQty, 7);
});

test('nhãn nhanh: nhãn hay dùng đứng đầu, không thêm trùng', () => {
  assert.deepEqual(quickTags([{ tags: ['y'] }, { tags: ['x'] }, { tags: ['x'] }]).slice(0, 2), ['x', 'y']);
  assert.equal(addTag('', 'x'), '#x');
  assert.equal(addTag('xong', 'x'), 'xong #x');
  assert.equal(addTag('xong #x', 'x'), 'xong #x');
});

test('kế hoạch lưu tiêu đề, lịch riêng và sao chép sang tuần sau', async () => {
  const [cat] = await listCatalog('shared', { userId: 'u-3' });
  const week = { start: '2026-12-07', end: '2026-12-13' };
  const next = { start: '2026-12-14', end: '2026-12-20' };
  const item = await addPlanEntry({ ownerId: 'u-3', type: 'week', range: week, catalogItem: cat, title: cat.name, qty: 4, deadline: '2026-12-11', startDate: '2026-12-08', workdays: [2, 4] });
  const task = (await listTasks({ assigneeId: 'u-3' })).find((t) => t.id === item.task_id);
  assert.deepEqual([task.start_date, task.workdays], ['2026-12-08', [2, 4]]);
  await setPlanTitle('u-3', 'week', week, 'Tuần thử');
  assert.equal((await findPlan('u-3', 'week', week.start)).title, 'Tuần thử');
  assert.equal(await copyPreviousPlan({ ownerId: 'u-3', type: 'week', range: next, catalog: [cat] }), 1);
  const [copied] = await listPlanItems((await ensurePlan('u-3', 'week', next)).id);
  assert.deepEqual([copied.start_date, copied.workdays], ['2026-12-15', [2, 4]]);
});

test('giao diện và SQL đã nối', () => {
  assert.match(read('src/pages/KeHoach.jsx'), /setPlanTitle\(ownerId, type, range, planTitle\)/);
  assert.match(read('src/pages/KeHoach.jsx'), /startDate: form\.startDate \|\| undefined, workdays: form\.workdays/);
  assert.match(read('src/components/TodayPlan.jsx'), /tags=\{quickTags\(logs\)\}/);
  assert.match(read('supabase/migrations/002_auth_plans.sql'), /tasks add column if not exists start_date date/);
});
