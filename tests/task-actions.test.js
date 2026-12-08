// YÊU CẦU (KPI): kiểm tiến độ, quyền vào, điểm nhóm KPI-MARK:48
import test from 'node:test';
import assert from 'node:assert/strict';
import { progressPatch, completePatch, periodOf } from '../src/lib/taskActions.js';
import { resolveAccess } from '../src/lib/access.js';
import { computeTeam, isAheadOfSchedule } from '../src/lib/scoring.js';

test('phần làm sau hạn được ghi là trễ', () => {
  const t = { planned_qty: 3, done_qty: 0, late_qty: 0, due_date: '2026-12-10' };
  const one = progressPatch(t, 1, new Date(2026, 11, 9, 10));
  assert.deepEqual([one.done_qty, one.on_time_qty, one.late_qty, one.status], [1, 1, 0, 'in_progress']);
  const all = completePatch({ ...t, ...one }, new Date(2026, 11, 12, 10));
  assert.deepEqual([all.done_qty, all.on_time_qty, all.late_qty, all.status], [3, 1, 2, 'done']);
  assert.equal(periodOf('2027-01-05'), '2027-01-01');
});

test('xong sáng sớm đúng ngày hạn không phải vượt tiến độ', () => {
  const completed_at = new Date(2026, 11, 15, 6).toISOString();
  assert.equal(isAheadOfSchedule({ completed_at, due_date: '2026-12-15' }), false);
});

test('hồ sơ chưa kích hoạt phải chờ', () => {
  assert.deepEqual(resolveAccess({ active: false }), { profile: null, pending: true });
  assert.equal(resolveAccess({ active: true }).pending, false);
});

test('người phụ trách có D và được cảnh báo', () => {
  const members = [{ id: 'm', role: 'manager' }, { id: 'a', role: 'member' }, { id: 'b', role: 'member' }];
  const mk = (id, done) => ({ assignee_id: id, base_points: 10, planned_qty: 1, done_qty: done, status: 'planned', period_month: '2026-12-01' });
  const [lead] = computeTeam(members, [mk('m', 1), mk('a', 1), mk('b', 0)], { periodMonth: '2026-12' });
  assert.equal(lead.computed.d, 0.5);
  assert.equal(lead.computed.kpi, 87.5);
  assert.notEqual(lead.warning, '');
});
