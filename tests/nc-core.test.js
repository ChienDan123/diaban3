// YÊU CẦU (NC): kiểm khóa đăng nhập, cổng, báo cáo hệ thống, hàm thuần tiến độ và luồng dữ liệu mẫu, dữ liệu GIẢ NC-MARK:28
import test from 'node:test';
import assert from 'node:assert/strict';
import { noticeFailure, clearFailures, lockStatus, WINDOW_MS } from '../src/lib/loginGuard.js';
import { gateState, passwordProblem, usernameProblem, wipeLocalData } from '../src/lib/gate.js';
import { buildReport, reportText } from '../src/lib/syscheck.js';
import {
  parseTags, periodRange, previousRange, nextRange, shiftDeadline, aggregate, filterLogs, scheduleForTask,
  buildAlerts, revertPatch, canEditLog, normalizeSettings, exportRows
} from '../src/lib/progress.js';
import { insertTasks, listTasks, listCatalog } from '../src/lib/data.js';
import {
  addProgress, removeProgress, updateProgress, listProgress, addPlanEntry, copyPreviousPlan, attachTasksToPlans,
  listPlanItems, ensurePlan, getScheduleSettings, saveScheduleSettings, callAdmin
} from '../src/lib/ncdata.js';

test('khóa đăng nhập: 5 lần sai trong 15 phút thì khóa, hết hạn thì mở', () => {
  const t0 = 1_000_000;
  let state = {};
  for (let i = 0; i < 4; i++) state = noticeFailure(state, 'Admin', t0 + i);
  assert.equal(lockStatus(state, 'admin', t0 + 10).locked, false);
  state = noticeFailure(state, 'ADMIN', t0 + 4);
  const lock = lockStatus(state, 'admin', t0 + 10);
  assert.equal(lock.locked, true);
  // YÊU CẦU (KPI2): khóa 5 phút KPI2-MARK:39
  assert.ok(lock.minutes >= 4 && lock.minutes <= 5);
  assert.equal(lockStatus(state, 'admin', t0 + WINDOW_MS + 10).locked, false);
  assert.equal(lockStatus(clearFailures(state, 'admin'), 'admin', t0 + 10).locked, false);
  assert.equal(lockStatus(state, 'nguoi-khac', t0 + 10).locked, false);
});

test('cổng đăng nhập và kiểm mật khẩu', () => {
  assert.equal(gateState({ loading: true, profile: null }), 'loading');
  assert.equal(gateState({ loading: false, profile: null }), 'login');
  assert.equal(gateState({ loading: false, profile: { must_change_password: true } }), 'change_password');
  assert.equal(gateState({ loading: false, profile: { must_change_password: false } }), 'app');
  assert.notEqual(passwordProblem('Ab1!'), '');
  assert.notEqual(passwordProblem('abcdefg1!'), '');
  assert.notEqual(passwordProblem('ABCDEFG1!'), '');
  assert.notEqual(passwordProblem('Abcdefgh!'), '');
  assert.notEqual(passwordProblem('Abcdefg12'), '');
  assert.notEqual(passwordProblem('Abcdef1!', 'abcdef1!'), '');
  assert.notEqual(passwordProblem('Abcdef1!', 'admin', 'Abcdef1!'), '');
  assert.equal(passwordProblem('Abcdef1!', 'admin'), '');
  assert.equal(usernameProblem('admin'), '');
  assert.notEqual(usernameProblem('ab'), '');
  assert.notEqual(usernameProblem('co dau cach'), '');
});

test('đăng xuất xóa cache dữ liệu và dữ liệu cục bộ, giữ giao diện sáng/tối', async () => {
  const deleted = [];
  const data = { theme: 'dark', nc_login_guard: '{}', kpi_sample_db_v1: 'x', kpi_notified_date: 'y' };
  let cleared = false;
  const env = {
    caches: { keys: async () => ['workbox-precache-v2', 'du-lieu-da-tai', 'khac'], delete: async (k) => { deleted.push(k); } },
    localStorage: {
      get length() { return Object.keys(data).length; },
      key: (i) => Object.keys(data)[i],
      removeItem: (k) => { delete data[k]; }
    },
    sessionStorage: { clear: () => { cleared = true; } }
  };
  await wipeLocalData(env);
  assert.deepEqual(deleted.sort(), ['du-lieu-da-tai', 'khac']);
  assert.deepEqual(Object.keys(data).sort(), ['nc_login_guard', 'theme']);
  assert.equal(cleared, true);
});

test('báo cáo kiểm tra hệ thống', () => {
  const names = ['profiles', 'invites', 'catalog_items', 'member_catalog', 'tasks', 'task_events', 'period_scores', 'group_settings', 'teams', 'plans', 'plan_items', 'progress_logs', 'login_attempts'];
  const db = {
    tables: names.map((name) => ({ name, exists: true, rls: true, policies: name === 'login_attempts' ? 0 : 2, anon_access: false })),
    functions: [{ name: 'login_lookup', exists: true }],
    columns: [{ name: 'profiles.username', exists: true }],
    constraints: [{ name: 'profiles_role_check', ok: true }],
    admin_count: 1, admin_must_change_password: false, realtime_tasks: true
  };
  const good = buildReport({ env: { url: true, key: true }, reachable: true, session: true, ping: { ok: true }, db });
  assert.equal(good.filter((r) => r.status === 'miss').length, 0);
  assert.equal(good.filter((r) => r.status === 'todo').length, 4);
  const bad = buildReport({
    env: { url: true, key: false }, reachable: true, session: true, ping: { ok: false, message: 'x' },
    db: { ...db, tables: [{ name: 'tasks', exists: true, rls: false, policies: 0, anon_access: true }], admin_count: 0 }
  });
  const rls = bad.find((r) => r.status === 'miss' && /RLS bật trên tasks/.test(r.label));
  assert.match(rls.sql, /enable row level security/);
  assert.ok(bad.some((r) => r.status === 'miss' && /anon/.test(r.label) && /revoke all/.test(r.sql)));
  assert.ok(bad.some((r) => r.status === 'miss' && /admin-user/.test(r.label)));
  assert.match(reportText(bad), /✗ .*RLS bật trên tasks/);
  assert.match(reportText(good), /^✓ /);
  const noDb = buildReport({ env: { url: true, key: true }, db: { error: 'lỗi' } });
  assert.ok(noDb.some((r) => r.status === 'miss' && /system_check/.test(r.label)));
});

test('thẻ, kỳ, sao chép hạn, tổng hợp, lọc', () => {
  assert.deepEqual(parseTags('Xong #báo-cáo, #Tuần1 #báo-cáo.'), ['báo-cáo', 'tuần1']);
  assert.deepEqual(parseTags(''), []);
  assert.deepEqual(periodRange('week', '2026-12-09'), { start: '2026-12-07', end: '2026-12-13' });
  assert.deepEqual(periodRange('month', '2026-12-15'), { start: '2026-12-01', end: '2026-12-31' });
  assert.deepEqual(periodRange('month', '2027-02-10'), { start: '2027-02-01', end: '2027-02-28' });
  assert.deepEqual(previousRange('month', '2026-12-01'), { start: '2026-11-01', end: '2026-11-30' });
  assert.deepEqual(previousRange('week', '2026-12-07'), { start: '2026-11-30', end: '2026-12-06' });
  assert.deepEqual(nextRange('month', '2026-12-31'), { start: '2027-01-01', end: '2027-01-31' });
  const nov = { start: '2026-11-01', end: '2026-11-30' };
  const dec = { start: '2026-12-01', end: '2026-12-31' };
  assert.equal(shiftDeadline('2026-11-30', nov, dec), '2026-12-31');
  assert.equal(shiftDeadline('2026-11-10', nov, dec), '2026-12-10');
  assert.equal(shiftDeadline(null, nov, dec), '2026-12-31');
  const logs = [
    { id: 'a', task_id: 't', user_id: 'u', log_date: '2026-12-01', qty: 2, note: 'xong #a', tags: ['a'] },
    { id: 'b', task_id: 't', user_id: 'u', log_date: '2026-12-02', qty: 3, note: 'Họp', tags: [] },
    { id: 'c', task_id: 't', user_id: 'v', log_date: '2026-12-08', qty: 4, note: '', tags: [], deleted_at: '2026-12-09' },
    { id: 'd', task_id: 't', user_id: 'v', log_date: '2026-12-08', qty: 5, note: '', tags: [] }
  ];
  assert.deepEqual(aggregate(filterLogs(logs), 'day').map((x) => [x.key, x.qty]), [['2026-12-01', 2], ['2026-12-02', 3], ['2026-12-08', 5]]);
  assert.deepEqual(aggregate(filterLogs(logs), 'week').map((x) => [x.key, x.qty]), [['2026-11-30', 5], ['2026-12-07', 5]]);
  assert.deepEqual(aggregate(filterLogs(logs), 'month').map((x) => [x.key, x.qty]), [['2026-12', 10]]);
  assert.equal(filterLogs(logs, { tag: '#a' }).length, 1);
  assert.equal(filterLogs(logs, { text: 'họp' }).length, 1);
  assert.equal(filterLogs(logs, { userId: 'v' }).length, 1);
  assert.equal(filterLogs(logs, { from: '2026-12-02', to: '2026-12-02' }).length, 1);
  assert.equal(exportRows(filterLogs(logs), { userName: () => 'N', taskTitle: () => 'V' }).length, 4);
});

test('lịch của đầu việc, cảnh báo, hoàn tác, quyền sửa báo cáo, cài đặt', () => {
  const task = { id: 't1', planned_qty: 100, done_qty: 0, due_date: '2026-12-31', created_at: '2026-12-01T03:00:00Z' };
  assert.equal(scheduleForTask(task, [], '2026-12-01').todayTarget, 5);
  const one = scheduleForTask(task, [{ task_id: 't1', log_date: '2026-12-01', qty: 1 }], '2026-12-02');
  assert.equal(one.remainingQty, 99);
  assert.equal(scheduleForTask({ ...task, done_qty: 10 }, [], '2026-12-02').remainingQty, 90);
  assert.equal(scheduleForTask({ ...task, due_date: '' }, [], '2026-12-02'), null);
  const late = { id: 't2', planned_qty: 10, done_qty: 0, due_date: '2026-12-03', created_at: '2026-12-01T03:00:00Z', status: 'planned', title: 'A' };
  const over = buildAlerts({ tasks: [late], logs: [], today: '2026-12-05' });
  assert.deepEqual(over.map((a) => a.type), ['overdue']);
  const kinds = buildAlerts({ tasks: [{ ...task, status: 'planned', title: 'B' }], logs: [], today: '2026-12-02' }).map((a) => a.type);
  assert.ok(kinds.includes('behind') && kinds.includes('no_report'));
  assert.deepEqual(buildAlerts({ tasks: [{ ...task, status: 'done' }], logs: [], today: '2026-12-02' }), []);
  assert.deepEqual(revertPatch({ planned_qty: 5, done_qty: 5, late_qty: 1, status: 'done', completed_at: 'x' }, 3),
    { done_qty: 2, late_qty: 1, on_time_qty: 1, status: 'in_progress', completed_at: null });
  const now = Date.parse('2026-12-08T10:00:00Z');
  assert.equal(canEditLog({ user_id: 'u', created_at: '2026-12-02T10:00:00Z' }, 'u', now), true);
  assert.equal(canEditLog({ user_id: 'u', created_at: '2026-11-30T10:00:00Z' }, 'u', now), false);
  assert.equal(canEditLog({ user_id: 'v', created_at: '2026-12-08T09:00:00Z' }, 'u', now), false);
  assert.deepEqual(normalizeSettings({ workdays: [6, 1, 9], holidays: ['2026-12-25', 'x'] }), { workdays: [1, 6], holidays: ['2026-12-25'] });
  assert.deepEqual(normalizeSettings({}).workdays, [1, 2, 3, 4, 5]);
});

test('luồng dữ liệu mẫu: báo cáo cập nhật đầu việc, hoàn tác, kế hoạch, sao chép, gắn việc đã giao', async () => {
  const [task] = await insertTasks([{
    title: 'Việc thử', base_points: 50, planned_qty: 5, done_qty: 0, on_time_qty: 0, late_qty: 0, assignee_id: 'u-1',
    status: 'planned', period_month: '2026-12-01', due_date: '2099-01-01', source: 'self', deleted_at: null
  }]);
  const first = await addProgress({ task, userId: 'u-1', qty: 2, note: 'xong #tuan1', logDate: '2026-12-01' });
  assert.deepEqual(first.tags, ['tuan1']);
  let now = (await listTasks({ assigneeId: 'u-1' })).find((t) => t.id === task.id);
  assert.deepEqual([now.done_qty, now.status], [2, 'in_progress']);
  const second = await addProgress({ task: now, userId: 'u-1', qty: 10, logDate: '2026-12-02' });
  now = (await listTasks({ assigneeId: 'u-1' })).find((t) => t.id === task.id);
  assert.deepEqual([now.done_qty, now.status], [5, 'done']);
  await removeProgress(second.id);
  now = (await listTasks({ assigneeId: 'u-1' })).find((t) => t.id === task.id);
  assert.deepEqual([now.done_qty, now.status], [2, 'in_progress']);
  assert.equal((await listProgress({ userId: 'u-1', taskId: task.id })).length, 1);
  await updateProgress(first.id, { qty: 3, note: 'sửa' });
  now = (await listTasks({ assigneeId: 'u-1' })).find((t) => t.id === task.id);
  assert.equal(now.done_qty, 3);
  await assert.rejects(addProgress({ task: now, userId: 'u-1', qty: 0 }));

  const [cat] = await listCatalog('shared', { userId: 'u-1' });
  const dec = { start: '2026-12-01', end: '2026-12-31' };
  await addPlanEntry({ ownerId: 'u-1', type: 'month', range: dec, catalogItem: cat, title: cat.name, unitLabel: cat.unit_label, qty: 4, deadline: '2026-12-31', createdBy: 'u-1' });
  const plan = await ensurePlan('u-1', 'month', dec);
  const items = await listPlanItems(plan.id);
  assert.equal(items.length, 1);
  assert.ok(items[0].task_id);
  const jan = { start: '2027-01-01', end: '2027-01-31' };
  assert.equal(await copyPreviousPlan({ ownerId: 'u-1', type: 'month', range: jan, catalog: [cat], createdBy: 'u-1' }), 1);
  assert.equal(await copyPreviousPlan({ ownerId: 'u-1', type: 'month', range: jan, catalog: [cat], createdBy: 'u-1' }), 0);
  const janPlan = await ensurePlan('u-1', 'month', jan);
  assert.equal((await listPlanItems(janPlan.id))[0].deadline, '2027-01-31');

  const [given] = await insertTasks([{
    title: 'Việc giao', base_points: 50, planned_qty: 3, done_qty: 0, assignee_id: 'u-2', status: 'planned',
    period_month: '2026-12-01', due_date: '2026-12-20', source: 'assigned', deleted_at: null
  }]);
  await attachTasksToPlans([given], [cat]);
  await attachTasksToPlans([given], [cat]);
  const planB = await ensurePlan('u-2', 'month', dec);
  assert.equal((await listPlanItems(planB.id)).filter((i) => i.task_id === given.id).length, 1);

  const saved = await saveScheduleSettings({ workdays: [1, 2, 3, 4, 5, 6], holidays: ['2026-12-25', 'x'] });
  assert.deepEqual(saved, { workdays: [1, 2, 3, 4, 5, 6], holidays: ['2026-12-25'] });
  assert.deepEqual(await getScheduleSettings(), saved);
  await assert.rejects(callAdmin('ping'));
});
