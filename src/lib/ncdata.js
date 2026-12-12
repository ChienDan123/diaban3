// YÊU CẦU (NC): lớp dữ liệu cho quản trị, kế hoạch, báo cáo tiến độ, kiểm tra hệ thống; có dữ liệu mẫu khi chưa có Supabase NC-MARK:50
import { getSupabase, listTasks, insertTasks, updateTask } from './data.js';
import { progressPatch, localDate } from './taskActions.js';
import {
  parseTags, revertPatch, taskRowFor, previousRange, shiftDeadline, periodRange, normalizeSettings, filterLogs
} from './progress.js';

const SAMPLE_KEY = 'nc_sample_v1';
const sid = () => 'nc-' + Math.random().toString(36).slice(2, 10);
let mem = null;

function st() {
  if (!mem) {
    try {
      const raw = localStorage.getItem(SAMPLE_KEY);
      if (raw) mem = JSON.parse(raw);
    } catch (e) {}
    if (!mem) mem = { plans: [], plan_items: [], progress_logs: [], settings: {} };
  }
  return mem;
}
function saveSt() {
  try {
    localStorage.setItem(SAMPLE_KEY, JSON.stringify(st()));
  } catch (e) {}
}

/* ---------------- Quản trị ---------------- */

export async function callAdmin(action, payload = {}) {
  const sb = await getSupabase();
  if (!sb) throw new Error('Chưa cấu hình máy chủ.');
  const { data, error } = await sb.functions.invoke('admin-user', { body: { action, ...payload } });
  if (error) {
    let message = 'Không gọi được máy chủ quản trị.';
    try {
      const body = await error.context.json();
      if (body && body.error) message = body.error;
    } catch (e) {}
    throw new Error(message);
  }
  return data;
}

// YÊU CẦU (KPI2): tự đổi tên đăng nhập KPI2-MARK:32
export async function changeUsername(username) {
  const sb = await getSupabase();
  if (!sb) throw new Error('Chưa cấu hình máy chủ.');
  // YÊU CẦU (KPI2): Edge Function đọc body.new_username và trả message khi lỗi. KPI2-MARK:37
  const { data, error } = await sb.functions.invoke('change-username', { body: { new_username: username } });
  if (error) {
    let message = '';
    let status = 0;
    try {
      status = error.context.status;
      // YÊU CẦU (KPI2): hàm dùng chung trả lỗi ở khóa `error` (common.ts, fail), vẫn đọc thêm `message` để tương thích. KPI2-MARK:26
            const body = await error.context.json();
            message = (body && (body.error || body.message)) || '';
    } catch (e) {}
    if (status === 409) throw new Error('Tên đăng nhập đã tồn tại.');
    if (status === 400) throw new Error('Tên đăng nhập 3–30 ký tự: chữ không dấu, số, dấu chấm, gạch dưới.');
    throw new Error(message || 'Không đổi được tên đăng nhập.');
  }
  return data;
}

export async function listTeams() {
  const sb = await getSupabase();
  if (!sb) return [];
  const { data, error } = await sb.from('teams').select('*').order('name');
  if (error) throw error;
  return data || [];
}

export async function createTeam(name) {
  const clean = String(name || '').trim();
  if (!clean || clean.length > 60) throw new Error('Tên tổ cần từ 1 đến 60 ký tự.');
  const sb = await getSupabase();
  if (!sb) throw new Error('Chưa cấu hình máy chủ.');
  const { data, error } = await sb.from('teams').insert({ name: clean }).select().single();
  if (error) throw new Error(error.code === '23505' ? 'Tên tổ đã tồn tại.' : 'Không tạo được tổ.');
  return data;
}

export async function runSystemCheck() {
  const env = import.meta.env || {};
  const out = { env: { url: Boolean(env.VITE_SUPABASE_URL), key: Boolean(env.VITE_SUPABASE_ANON_KEY) }, reachable: false, session: false, ping: null, db: null };
  const sb = await getSupabase();
  if (!sb) return out;
  try {
    const { data } = await sb.auth.getSession();
    out.session = Boolean(data && data.session);
  } catch (e) {}
  try {
    await callAdmin('ping');
    out.ping = { ok: true };
  } catch (e) {
    out.ping = { ok: false, message: e.message };
  }
  try {
    const { data, error } = await sb.rpc('system_check');
    if (error) {
      out.db = { error: error.message };
      out.reachable = !/fetch|network/i.test(error.message || '');
    } else {
      out.db = data;
      out.reachable = true;
    }
  } catch (e) {
    out.db = { error: e.message };
  }
  // YÊU CẦU (KPI2): ping 3 hàm và gọi kpi_health_check KPI2-MARK:40
  out.pings = [];
  for (const name of ['bootstrap-admin', 'change-username', 'admin-manage-user']) {
    try {
      const { data, error } = await sb.functions.invoke(name, { body: { ping: true } });
      out.pings.push({ name, ok: !error && Boolean(data && data.ok) });
    } catch (e) {
      out.pings.push({ name, ok: false });
    }
  }
  try {
    const { data, error } = await sb.rpc('kpi_health_check');
    out.health = error ? { error: error.message } : data;
  } catch (e) {
    out.health = { error: e.message };
  }
  out.address = typeof window === 'undefined' ? '' : window.location.origin + window.location.pathname;
  return out;
}

/* ---------------- Cài đặt ngày làm việc ---------------- */

export async function getScheduleSettings() {
  const sb = await getSupabase();
  if (!sb) return normalizeSettings(st().settings);
  const { data, error } = await sb.from('group_settings').select('key,value').in('key', ['workdays', 'holidays']);
  if (error) throw error;
  const raw = {};
  for (const r of data || []) raw[r.key] = r.value;
  return normalizeSettings(raw);
}

export async function saveScheduleSettings(input) {
  const clean = normalizeSettings(input);
  const sb = await getSupabase();
  if (!sb) {
    st().settings = clean;
    saveSt();
    return clean;
  }
  const { error } = await sb.from('group_settings').upsert(
    [{ key: 'workdays', value: clean.workdays }, { key: 'holidays', value: clean.holidays }],
    { onConflict: 'key' }
  );
  if (error) throw error;
  return clean;
}

/* ---------------- Báo cáo tiến độ ---------------- */

export async function addProgress({ task, userId, qty = 1, note = '', logDate }) {
  const n = Math.floor(Number(qty));
  if (!Number.isFinite(n) || n < 1) throw new Error('Số lượng phải từ 1 trở lên.');
  const date = logDate || localDate();
  const text = String(note || '').trim() || null;
  const row = { task_id: task.id, user_id: userId, log_date: date, qty: n, note: text };
  const sb = await getSupabase();
  if (!sb) {
    const patch = progressPatch(task, n, new Date(`${date}T12:00:00`));
    const saved = {
      id: sid(), created_at: new Date().toISOString(), deleted_at: null, tags: parseTags(text),
      applied: patch.done_qty - (Number(task.done_qty) || 0), ...row
    };
    st().progress_logs.push(saved);
    saveSt();
    await updateTask(task.id, patch);
    return saved;
  }
  const { data, error } = await sb.from('progress_logs').insert(row).select().single();
  if (error) throw error;
  return data;
}

export async function listProgress({ userId, from, to, taskId } = {}) {
  const sb = await getSupabase();
  if (!sb) return filterLogs(st().progress_logs, { userId, from, to, taskId });
  let q = sb.from('progress_logs').select('*').is('deleted_at', null);
  if (userId) q = q.eq('user_id', userId);
  if (taskId) q = q.eq('task_id', taskId);
  if (from) q = q.gte('log_date', from);
  if (to) q = q.lte('log_date', to);
  const { data, error } = await q.order('log_date', { ascending: false }).order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function removeProgress(id) {
  const sb = await getSupabase();
  if (!sb) {
    const log = st().progress_logs.find((l) => l.id === id);
    if (!log || log.deleted_at) return;
    log.deleted_at = new Date().toISOString();
    saveSt();
    const task = (await listTasks({ includeDeleted: true })).find((t) => t.id === log.task_id);
    if (task) await updateTask(task.id, revertPatch(task, log.applied === undefined ? log.qty : log.applied));
    return;
  }
  const { error } = await sb.from('progress_logs').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}

export async function updateProgress(id, { qty, note }) {
  const n = Math.floor(Number(qty));
  if (!Number.isFinite(n) || n < 1) throw new Error('Số lượng phải từ 1 trở lên.');
  const text = String(note || '').trim() || null;
  const sb = await getSupabase();
  if (!sb) {
    const log = st().progress_logs.find((l) => l.id === id && !l.deleted_at);
    if (!log) throw new Error('Không tìm thấy báo cáo.');
    await removeProgress(id);
    const fresh = (await listTasks({ includeDeleted: true })).find((t) => t.id === log.task_id);
    return addProgress({ task: fresh, userId: log.user_id, qty: n, note: text, logDate: log.log_date });
  }
  const { data, error } = await sb.from('progress_logs').update({ qty: n, note: text }).eq('id', id).select().single();
  if (error) throw error;
  return data;
}

/* ---------------- Kế hoạch tuần/tháng ---------------- */

export async function findPlan(ownerId, type, start) {
  const sb = await getSupabase();
  if (!sb) return st().plans.find((p) => p.owner_id === ownerId && p.period_type === type && p.period_start === start) || null;
  const { data, error } = await sb.from('plans').select('*')
    .eq('owner_id', ownerId).eq('period_type', type).eq('period_start', start).maybeSingle();
  if (error) throw error;
  return data || null;
}

export async function ensurePlan(ownerId, type, range) {
  const found = await findPlan(ownerId, type, range.start);
  if (found) return found;
  const row = { owner_id: ownerId, period_type: type, period_start: range.start, period_end: range.end, status: 'active' };
  const sb = await getSupabase();
  if (!sb) {
    const saved = { id: sid(), created_at: new Date().toISOString(), ...row };
    st().plans.push(saved);
    saveSt();
    return saved;
  }
  const { data, error } = await sb.from('plans').upsert(row, { onConflict: 'owner_id,period_type,period_start' }).select().single();
  if (error) throw error;
  return data;
}

// YÊU CẦU (KPI2): tiêu đề kế hoạch KPI2-MARK:53
export async function setPlanTitle(ownerId, type, range, title) {
  const plan = await ensurePlan(ownerId, type, range);
  const clean = String(title || '').trim() || null;
  const sb = await getSupabase();
  if (!sb) {
    plan.title = clean;
    saveSt();
    return plan;
  }
  const { data, error } = await sb.from('plans').update({ title: clean }).eq('id', plan.id).select().single();
  if (error) throw error;
  return data;
}

export async function listPlanItems(planId) {
  const sb = await getSupabase();
  if (!sb) return st().plan_items.filter((i) => i.plan_id === planId);
  const { data, error } = await sb.from('plan_items').select('*').eq('plan_id', planId).order('deadline', { nullsFirst: false });
  if (error) throw error;
  return data || [];
}

export async function insertPlanItem(row) {
  const sb = await getSupabase();
  if (!sb) {
    const saved = { id: sid(), ...row };
    st().plan_items.push(saved);
    saveSt();
    return saved;
  }
  const { data, error } = await sb.from('plan_items').insert(row).select().single();
  if (error) throw error;
  return data;
}

export async function removePlanItem(id) {
  const sb = await getSupabase();
  if (!sb) {
    st().plan_items = st().plan_items.filter((i) => i.id !== id);
    saveSt();
    return;
  }
  const { error } = await sb.from('plan_items').delete().eq('id', id);
  if (error) throw error;
}

/** Thêm một mục vào kế hoạch; mục từ danh mục sinh luôn đầu việc để báo cáo được. */
export async function addPlanEntry({ ownerId, type, range, catalogItem, title, unitLabel, qty, deadline, note = '', createdBy, startDate, workdays }) {
  const plan = await ensurePlan(ownerId, type, range);
  const target = Math.max(1, Math.floor(Number(qty) || 1));
  let taskId = null;
  if (catalogItem) {
    const made = await insertTasks([taskRowFor({ item: catalogItem, ownerId, qty: target, dueDate: deadline, note, createdBy, startDate, workdays })]);
    taskId = (made && made[0] && made[0].id) || null;
  }
  return insertPlanItem({
    // YÊU CẦU (KPI2): lưu ngày bắt đầu và ngày làm việc riêng KPI2-MARK:53
    ...(startDate ? { start_date: startDate } : {}),
    ...(workdays && workdays.length ? { workdays } : {}),
    plan_id: plan.id, task_id: taskId, catalog_item_id: catalogItem ? catalogItem.id : null,
    title, unit_label: unitLabel || null, target_qty: target, deadline, note: note || null
  });
}

export async function copyPreviousPlan({ ownerId, type, range, catalog = [], createdBy }) {
  const prevRange = previousRange(type, range.start);
  const prev = await findPlan(ownerId, type, prevRange.start);
  if (!prev) return 0;
  const cur = await ensurePlan(ownerId, type, range);
  // YÊU CẦU (KPI2): mang theo tiêu đề kế hoạch kỳ trước, không đè tiêu đề đã đặt. KPI2-MARK:59
  if (prev.title && !cur.title) await setPlanTitle(ownerId, type, range, prev.title);
  const have = await listPlanItems(cur.id);
  let count = 0;
  for (const it of await listPlanItems(prev.id)) {
    if (have.some((h) => h.title === it.title && (h.catalog_item_id || null) === (it.catalog_item_id || null))) continue;
    await addPlanEntry({
      ownerId, type, range, catalogItem: catalog.find((c) => c.id === it.catalog_item_id) || null,
      title: it.title, unitLabel: it.unit_label, qty: it.target_qty,
      deadline: shiftDeadline(it.deadline, prevRange, range), note: it.note || '', createdBy,
      // YÊU CẦU (KPI2): sao chép cả ngày bắt đầu và ngày làm việc riêng KPI2-MARK:53
      startDate: it.start_date ? shiftDeadline(it.start_date, prevRange, range) : undefined,
      workdays: it.workdays || undefined
    });
    count += 1;
  }
  return count;
}

/** Giao việc xong thì gắn từng đầu việc vào kế hoạch tháng của người nhận. */
export async function attachTasksToPlans(tasks, catalog = []) {
  for (const t of tasks || []) {
    if (!t || !t.assignee_id || !t.due_date) continue;
    const due = String(t.due_date).slice(0, 10);
    const plan = await ensurePlan(t.assignee_id, 'month', periodRange('month', due));
    if ((await listPlanItems(plan.id)).some((i) => i.task_id === t.id)) continue;
    const cat = catalog.find((c) => c.id === t.catalog_item_id);
    await insertPlanItem({
      plan_id: plan.id, task_id: t.id, catalog_item_id: t.catalog_item_id || null, title: t.title,
      unit_label: (cat && cat.unit_label) || null, target_qty: Math.max(1, Number(t.planned_qty) || 1),
      deadline: due, note: t.note || null
    });
  }
}
