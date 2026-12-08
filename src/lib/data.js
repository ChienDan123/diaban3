// YÊU CẦU (KPI): lớp dữ liệu dùng chung cho F/G/H; có Supabase thì dùng, chưa có thì dữ liệu mẫu trong bộ nhớ KPI-MARK:51
// Không đoán tên hàm của nhánh C/D: nếu src/lib/supabase.js tồn tại thì import động, ngược lại dùng mẫu.
import { occurrencesBetween } from './recurrence.js';
import { requestToTask } from './taskView.js';
// YÊU CẦU (KPI2): dùng isManagerRole thay cho so sánh vai trò trực tiếp KPI2-MARK:34
import { typeFields, assertKeepsAdmin, isManagerRole } from './roles.js';

export const SHARED = 'shared';
export const PERSONAL = 'personal';
// YÊU CẦU (KPI): đọc khóa theo dạng Vite thay được, node vẫn chạy KPI-MARK:51
const env = import.meta.env || {};
export const SAMPLE_MODE = !env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY;

/** Khóa lưu dữ liệu mẫu trong bộ nhớ trình duyệt để tải lại trang không mất. */
const SAMPLE_KEY = 'kpi_sample_db_v1';

// YÊU CẦU (KPI): ngày theo giờ máy, không lệch múi giờ KPI-MARK:54
export const toLocalIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const iso = toLocalIso;
const monthStart = (periodMonth) => `${String(periodMonth).slice(0, 7)}-01`;
const uid = () => 'id-' + Math.random().toString(36).slice(2, 10);

/** Dữ liệu mẫu tiếng Việt, chỉ việc văn phòng chung. */
function makeSample() {
  const today = new Date();
  const thisMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const m = monthStart(thisMonth);
  const people = [
    { id: 'u-manager', email: 'quan.ly@vi-du.com', full_name: 'Nguyễn Quản Lý', role: 'manager', is_admin: true, active: true },
    ...['An', 'Bình', 'Châu', 'Dũng', 'Giang', 'Hòa', 'Khánh'].map((ten, i) => ({
      id: 'u-' + (i + 1),
      email: `thanh.vien${i + 1}@vi-du.com`,
      full_name: `Trần Thị ${ten}`,
      role: 'member',
      active: true
    }))
  ];
  const catalog = [
    { id: 'c-1', scope: 'shared', owner_id: null, name: 'Báo cáo tuần', product_label: 'Báo cáo', base_points: 70, unit_label: 'báo cáo', recurrence: { freq: 'weekly', interval: 1, weekdays: [5] }, default_qty: 1, active: true, source_item_id: null, status: 'approved' },
    { id: 'c-2', scope: 'shared', owner_id: null, name: 'Kế hoạch tháng', product_label: 'Kế hoạch', base_points: 80, unit_label: 'bản', recurrence: { freq: 'monthly', interval: 1, day_of_month: 25 }, default_qty: 1, active: true, source_item_id: null, status: 'approved' },
    { id: 'c-3', scope: 'shared', owner_id: null, name: 'Hồ sơ đề xuất', product_label: 'Hồ sơ', base_points: 50, unit_label: 'hồ sơ', recurrence: null, default_qty: 1, active: true, source_item_id: null, status: 'approved' },
    { id: 'c-4', scope: 'personal', owner_id: 'u-1', name: 'Tổng hợp số liệu tuần', product_label: 'Bảng số liệu', base_points: 60, unit_label: 'bảng', recurrence: { freq: 'weekly', interval: 1, weekdays: [4] }, default_qty: 1, active: true, source_item_id: null, status: 'approved' },
    { id: 'c-5', scope: 'personal', owner_id: 'u-2', name: 'Rà soát văn bản đến', product_label: 'Danh mục rà soát', base_points: 40, unit_label: 'danh mục', recurrence: null, default_qty: 1, active: true, source_item_id: null, status: 'approved' },
    { id: 'c-6', scope: 'personal', owner_id: 'u-3', name: 'Chuẩn bị tài liệu họp giao ban', product_label: 'Bộ tài liệu', base_points: 55, unit_label: 'bộ', recurrence: null, default_qty: 1, active: true, source_item_id: null, status: 'pending' }
  ];
  const tasks = [];
  const add = (o) => tasks.push({
    id: uid(), catalog_item_id: null, product_label: '', base_points: 50, planned_qty: 1, done_qty: 0,
    on_time_qty: 0, late_qty: 0, assignee_id: 'u-1', assigned_by: null, created_by: 'u-1',
    period_month: m, due_date: iso(today), status: 'planned', quality_level: 'ok', rework_count: 0,
    reminder_count: 0, note: '', source: 'self', template_id: null, deleted_at: null,
    created_at: new Date().toISOString(), completed_at: null, ...o
  });
  for (let i = 1; i <= 7; i++) {
    const due = new Date(today);
    due.setDate(today.getDate() + (i - 4));
    add({ assignee_id: 'u-' + i, title: 'Báo cáo tuần ' + i, product_label: 'Báo cáo', base_points: 70, planned_qty: 2, done_qty: i <= 4 ? 2 : i === 5 ? 1 : 0, on_time_qty: i <= 4 ? 2 : 0, late_qty: i === 5 ? 1 : 0, due_date: iso(due), status: i <= 4 ? 'done' : 'in_progress', completed_at: i <= 4 ? new Date().toISOString() : null, catalog_item_id: 'c-1', source: 'recurring' });
    add({ assignee_id: 'u-' + i, title: 'Kế hoạch tháng', product_label: 'Kế hoạch', base_points: 80, planned_qty: 1, done_qty: i % 2 === 0 ? 1 : 0, on_time_qty: i % 2 === 0 ? 1 : 0, due_date: iso(new Date(today.getFullYear(), today.getMonth(), 25)), status: i % 2 === 0 ? 'done' : 'planned', completed_at: i % 2 === 0 ? new Date().toISOString() : null, catalog_item_id: 'c-2' });
  }
  add({ assignee_id: 'u-1', title: 'Hồ sơ đề xuất số 12', product_label: 'Hồ sơ', base_points: 50, planned_qty: 3, done_qty: 3, on_time_qty: 3, due_date: iso(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)), status: 'done', completed_at: new Date().toISOString(), catalog_item_id: 'c-3', source: 'assigned', assigned_by: 'u-manager' });
  add({ assignee_id: 'u-2', title: 'Tổng hợp số liệu tuần 49', product_label: 'Bảng số liệu', base_points: 60, planned_qty: 1, done_qty: 0, due_date: iso(today), status: 'planned', catalog_item_id: 'c-4' });
  add({ assignee_id: 'u-3', title: 'Việc phát sinh: bổ sung phụ lục báo cáo', product_label: 'Phụ lục', base_points: 45, planned_qty: 1, done_qty: 0, due_date: iso(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 2)), status: 'planned', source: 'self', catalog_item_id: null });

  const member_catalog = [
    { member_id: 'u-1', catalog_item_id: 'c-1', hidden: false },
    { member_id: 'u-1', catalog_item_id: 'c-2', hidden: false },
    { member_id: 'u-1', catalog_item_id: 'c-3', hidden: true },
    { member_id: 'u-2', catalog_item_id: 'c-1', hidden: false },
    { member_id: 'u-2', catalog_item_id: 'c-2', hidden: false }
  ];
  const period_scores = people.filter((p) => p.role === 'member').map((p, i) => {
    const kpi = [92.5, 81.2, 68.4, 55.0, 47.3, 73.8, 60.1][i];
    const common = 30;
    return {
      id: 's-' + p.id, member_id: p.id, period_month: m, a: 0.95, b: 0.9, c: 0.88, d: 0,
      kpi, common_score: common, total: Math.round((common + kpi * 0.7) * 100) / 100,
      group_no: kpi >= 70 ? 1 : kpi >= 50 ? 2 : 3, rating: '', locked: false
    };
  });
  return {
    mode: 'sample',
    current_user_id: 'u-manager',
    profiles: people,
    invites: [{ id: 'i-1', email: 'moi.mot@vi-du.com', role: 'member', invited_by: 'u-manager', created_at: new Date().toISOString() }],
    catalog_items: catalog,
    member_catalog,
    tasks,
    task_events: [],
    period_scores,
    group_settings: [{ key: 'late_mode', value: 'reminder' }]
  };
}

function loadSample() {
  try {
    const raw = localStorage.getItem(SAMPLE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  const db = makeSample();
  saveSample(db);
  return db;
}

function saveSample(db) {
  try {
    localStorage.setItem(SAMPLE_KEY, JSON.stringify(db));
  } catch (e) {}
}

let sampleDb = null;
function db() {
  if (!sampleDb) sampleDb = loadSample();
  return sampleDb;
}

/** Lấy Supabase client nếu nhánh C đã có; nếu không trả null. */
let sbPromise = null;
export function getSupabase() {
  if (SAMPLE_MODE) return Promise.resolve(null);
  if (!sbPromise) {
    sbPromise = import('./supabase.js')
      .then((m) => (typeof m.getSupabase === 'function' ? m.getSupabase() : m.supabase || null))
      .catch(() => null);
  }
  return sbPromise;
}

/* ---------------- Hồ sơ và người dùng ---------------- */

export async function listProfiles() {
  const sb = await getSupabase();
  if (!sb) return db().profiles;
  const { data, error } = await sb.from('profiles').select('*').order('full_name');
  if (error) throw error;
  return data || [];
}

export async function currentUser() {
  const sb = await getSupabase();
  if (!sb) {
    const d = db();
    return d.profiles.find((p) => p.id === d.current_user_id) || null;
  }
  const { data: auth } = await sb.auth.getUser();
  const id = auth?.user?.id;
  if (!id) return null;
  const { data } = await sb.from('profiles').select('*').eq('id', id).maybeSingle();
  return data || null;
}

/* ---------------- Danh mục ---------------- */

/**
 * @param {'shared'|'personal'|'pending'} tab
 * @param {{userId?:string}} [opts]
 */
export async function listCatalog(tab, opts = {}) {
  const sb = await getSupabase();
  if (!sb) {
    const d = db();
    let rows = d.catalog_items.slice();
    if (tab === 'shared') rows = rows.filter((c) => c.scope === 'shared' && c.status === 'approved');
    // YÊU CẦU (KPI): quản lý xem được mục của mọi người KPI-MARK:55
    rows = rows.filter((c) => c.active !== false);
    if (tab === 'personal') rows = rows.filter((c) => c.scope === 'personal' && (opts.allPersonal || c.owner_id === opts.userId));
    if (tab === 'pending') rows = rows.filter((c) => c.status === 'pending' && (opts.allPersonal || c.owner_id === opts.userId));
    const hidden = new Set(
      d.member_catalog.filter((m) => m.member_id === opts.userId && m.hidden).map((m) => m.catalog_item_id)
    );
    return rows.map((c) => ({
      ...c,
      hidden: hidden.has(c.id),
      group_label: c.base_points >= 70 ? 'Nhóm 3' : c.base_points >= 50 ? 'Nhóm 2' : 'Nhóm 1'
    }));
  }
  let q = sb.from('catalog_items').select('*').eq('active', true);
  if (tab === 'shared') q = q.eq('scope', 'shared').eq('status', 'approved').order('name');
  // YÊU CẦU (KPI): quản lý xem được mục của mọi người KPI-MARK:55
  if (tab === 'personal') {
    q = q.eq('scope', 'personal');
    if (!opts.allPersonal) q = q.eq('owner_id', opts.userId);
    q = q.order('name');
  }
  if (tab === 'pending') {
    q = q.eq('status', 'pending');
    if (!opts.allPersonal) q = q.eq('owner_id', opts.userId);
    q = q.order('created_at');
  }
  const { data, error } = await q;
  if (error) throw error;
  // YÊU CẦU (KPI): gắn trạng thái ẩn mục chung của riêng mình KPI-MARK:55
  if (!opts.userId) return data || [];
  const { data: links, error: linkError } = await sb.from('member_catalog').select('catalog_item_id,hidden').eq('member_id', opts.userId);
  if (linkError) throw linkError;
  return applyHidden(data || [], links || []);
}

export function applyHidden(items, links) {
  const hidden = new Set(links.filter((l) => l.hidden).map((l) => l.catalog_item_id));
  return items.map((c) => ({ ...c, hidden: hidden.has(c.id) }));
}

/** Bật/tắt một mục chung cho riêng mình. */
export async function setSharedHidden(userId, catalogItemId, hidden) {
  const sb = await getSupabase();
  if (!sb) {
    const d = db();
    const row = d.member_catalog.find((m) => m.member_id === userId && m.catalog_item_id === catalogItemId);
    if (row) row.hidden = hidden;
    else d.member_catalog.push({ member_id: userId, catalog_item_id: catalogItemId, hidden });
    saveSample(d);
    return;
  }
  const { error } = await sb
    .from('member_catalog')
    .upsert({ member_id: userId, catalog_item_id: catalogItemId, hidden }, { onConflict: 'member_id,catalog_item_id' });
  if (error) throw error;
}

/** Nhân bản một mục thành mục riêng của mình. */
export async function cloneToPersonal(item, userId) {
  const payload = {
    scope: 'personal',
    owner_id: userId,
    name: item.name,
    product_label: item.product_label,
    base_points: item.base_points,
    unit_label: item.unit_label,
    recurrence: item.recurrence || null,
    default_qty: item.default_qty || 1,
    active: true,
    source_item_id: item.id,
    status: 'approved'
  };
  return insertCatalog(payload);
}

export async function insertCatalog(payload) {
  const sb = await getSupabase();
  if (!sb) {
    const d = db();
    const row = { id: uid(), created_at: new Date().toISOString(), ...payload };
    d.catalog_items.push(row);
    saveSample(d);
    return row;
  }
  const { data, error } = await sb.from('catalog_items').insert(payload).select().single();
  if (error) throw error;
  return data;
}

export async function updateCatalog(id, patch) {
  const sb = await getSupabase();
  if (!sb) {
    const d = db();
    const row = d.catalog_items.find((c) => c.id === id);
    if (row) Object.assign(row, patch);
    saveSample(d);
    return row;
  }
  const { data, error } = await sb.from('catalog_items').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data;
}

/** Manager đưa mục riêng của thành viên vào danh mục chung (bản sao, ghi source_item_id). */
export async function promoteToShared(item, managerId) {
  const payload = {
    scope: 'shared',
    owner_id: null,
    name: item.name,
    product_label: item.product_label,
    base_points: item.base_points,
    unit_label: item.unit_label,
    recurrence: item.recurrence || null,
    default_qty: item.default_qty || 1,
    active: true,
    source_item_id: item.id,
    status: 'approved'
  };
  // YÊU CẦU (KPI): chỉ tạo một bản sao, không sửa mục gốc KPI-MARK:55
  const shared = await listCatalog('shared', { userId: managerId });
  const existed = shared.find((c) => c.source_item_id === item.id);
  if (existed) return existed;
  return insertCatalog(payload);
}

/** Duyệt hoặc từ chối một mục đang chờ. */
export async function decideCatalog(id, status) {
  // YÊU CẦU (KPI): từ chối là ngừng dùng mục KPI-MARK:55
  if (status === 'rejected') return updateCatalog(id, { active: false });
  const row = await updateCatalog(id, { status });
  // YÊU CẦU (KPI): duyệt việc phát sinh thì tạo đầu việc KPI-MARK:59
  if (status === 'approved' && row?.request) {
    await insertTasks([requestToTask(row)]);
    await updateCatalog(id, { request: null });
  }
  return row;
}

/* ---------------- Đầu việc ---------------- */

// YÊU CẦU (KPI): lọc đúng tháng và tôn trọng includeDeleted KPI-MARK:54
export function applyTaskFilter(query, filter = {}) {
  let q = query;
  if (!filter.includeDeleted) q = q.is('deleted_at', null);
  if (filter.assigneeId) q = q.eq('assignee_id', filter.assigneeId);
  if (filter.periodMonth) q = q.eq('period_month', monthStart(filter.periodMonth));
  return q;
}

export async function listTasks(filter = {}) {
  const sb = await getSupabase();
  if (!sb) {
    const d = db();
    return d.tasks.filter((t) => {
      if (!filter.includeDeleted && t.deleted_at) return false;
      if (filter.assigneeId && t.assignee_id !== filter.assigneeId) return false;
      if (filter.periodMonth && String(t.period_month).slice(0, 7) !== String(filter.periodMonth).slice(0, 7)) return false;
      return true;
    });
  }
  // YÊU CẦU (KPI): dùng bộ lọc chung KPI-MARK:54
  const q = applyTaskFilter(sb.from('tasks').select('*'), filter);
  const { data, error } = await q.order('due_date');
  if (error) throw error;
  return data || [];
}

export async function insertTasks(rows) {
  const sb = await getSupabase();
  if (!sb) {
    const d = db();
    const list = (Array.isArray(rows) ? rows : [rows]).map((r) => ({
      id: uid(), created_at: new Date().toISOString(), ...r
    }));
    d.tasks.push(...list);
    saveSample(d);
    return list;
  }
  const { data, error } = await sb.from('tasks').insert(rows).select();
  if (error) throw error;
  return data;
}

export async function updateTask(id, patch) {
  const sb = await getSupabase();
  if (!sb) {
    const d = db();
    const t = d.tasks.find((x) => x.id === id);
    if (t) Object.assign(t, patch);
    saveSample(d);
    return t;
  }
  const { data, error } = await sb.from('tasks').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data;
}

export async function logEvent(ev) {
  const sb = await getSupabase();
  if (!sb) {
    db().task_events.push({ id: uid(), created_at: new Date().toISOString(), ...ev });
    saveSample(db());
    return;
  }
  const { error } = await sb.from('task_events').insert(ev);
  if (error) throw error;
}

/**
 * Sinh đầu việc lặp cho một mục danh mục trong một kỳ.
 * Chống trùng bằng template_id + due_date.
 */
export async function generateRecurring(item, userId, periodMonth) {
  if (!item || !item.recurrence) return [];
  const start = monthStart(periodMonth);
  const [y, m] = start.split('-').map(Number);
  const end = iso(new Date(y, m, 0));
  const dates = occurrencesBetween(item.recurrence, start, end);
  if (!dates.length) return [];
  // YÊU CẦU (KPI): không sinh lại việc đã xoá KPI-MARK:57
  const existing = await listTasks({ assigneeId: userId, periodMonth, includeDeleted: true });
  const seen = new Set(existing.filter((t) => t.template_id === item.id).map((t) => String(t.due_date).slice(0, 10)));
  const rows = dates
    .filter((d) => !seen.has(d))
    .map((d) => ({
      catalog_item_id: item.id,
      title: item.name,
      product_label: item.product_label,
      base_points: item.base_points,
      planned_qty: item.default_qty || 1,
      done_qty: 0,
      on_time_qty: 0,
      late_qty: 0,
      assignee_id: userId,
      assigned_by: null,
      created_by: userId,
      period_month: start,
      due_date: d,
      status: 'planned',
      quality_level: 'ok',
      rework_count: 0,
      reminder_count: 0,
      note: '',
      source: 'recurring',
      template_id: item.id,
      deleted_at: null,
      completed_at: null
    }));
  if (!rows.length) return [];
  return insertTasks(rows);
}

/* ---------------- Điểm kỳ ---------------- */

export async function listPeriodScores(periodMonth) {
  const sb = await getSupabase();
  if (!sb) {
    return db().period_scores.filter((s) => String(s.period_month).slice(0, 7) === String(periodMonth).slice(0, 7));
  }
  const { data, error } = await sb.from('period_scores').select('*').eq('period_month', monthStart(periodMonth));
  if (error) throw error;
  return data || [];
}

export async function upsertPeriodScore(row) {
  const sb = await getSupabase();
  if (!sb) {
    const d = db();
    const i = d.period_scores.findIndex(
      (s) => s.member_id === row.member_id && String(s.period_month).slice(0, 7) === String(row.period_month).slice(0, 7)
    );
    if (i >= 0) d.period_scores[i] = { ...d.period_scores[i], ...row };
    else d.period_scores.push({ id: uid(), ...row });
    saveSample(d);
    return;
  }
  const { error } = await sb.from('period_scores').upsert(row, { onConflict: 'member_id,period_month' });
  if (error) throw error;
}

/* ---------------- Mời thành viên ---------------- */

export async function listInvites() {
  const sb = await getSupabase();
  if (!sb) return db().invites;
  const { data, error } = await sb.from('invites').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function inviteEmail(email, role, invitedBy) {
  // YÊU CẦU (KPI): kiểm email, mời lại không tạo trùng KPI-MARK:61
  const payload = { email: String(email).trim().toLowerCase(), role, invited_by: invitedBy };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) throw new Error('Địa chỉ email không hợp lệ.');
  const sb = await getSupabase();
  if (!sb) {
    const d = db();
    const old = d.invites.find((i) => i.email === payload.email);
    if (old) Object.assign(old, payload);
    else d.invites.push({ id: uid(), created_at: new Date().toISOString(), ...payload });
    saveSample(d);
    return;
  }
  const { error } = await sb.from('invites').upsert(payload, { onConflict: 'email' });
  if (error) throw error;
}

export async function removeInvite(id) {
  const sb = await getSupabase();
  if (!sb) {
    const d = db();
    d.invites = d.invites.filter((i) => i.id !== id);
    saveSample(d);
    return;
  }
  const { error } = await sb.from('invites').delete().eq('id', id);
  if (error) throw error;
}

export async function setMemberRole(id, role) {
  const sb = await getSupabase();
  if (!sb) {
    const d = db();
    // YÊU CẦU (KPI): giữ ít nhất một quản lý, đồng bộ lời mời KPI-MARK:62
    // YÊU CẦU (KPI2): quản lý gồm Quản lý, Tổ trưởng, Tổ phó, cùng danh sách với roles.js KPI2-MARK:35
    const p = d.profiles.find((x) => x.id === id);
    if (!p) return;
    const others = d.profiles.some((x) => x.id !== id && isManagerRole(x) && x.active !== false);
    if (isManagerRole(p) && !isManagerRole({ role }) && !others) throw new Error('Nhóm phải còn ít nhất một người quản lý.');
    p.role = role;
    saveSample(d);
    return;
  }
  const { data, error } = await sb.from('profiles').update({ role }).eq('id', id).select('email').single();
  if (error) throw error;
  const { error: inviteError } = await sb.from('invites').update({ role }).eq('email', data.email);
  if (inviteError) throw inviteError;
}

// YÊU CẦU (KPI): Realtime và quy ước việc chậm KPI-MARK:67
export function subscribeTasks(onChange) {
  let stop = () => {};
  let closed = false;
  getSupabase().then((sb) => {
    if (!sb || closed) return;
    const channel = sb
      .channel(`tasks-${uid()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, onChange)
      .subscribe();
    stop = () => sb.removeChannel(channel);
  });
  return () => {
    closed = true;
    stop();
  };
}

export async function getLateMode() {
  const sb = await getSupabase();
  if (!sb) return db().group_settings.find((s) => s.key === 'late_mode')?.value || 'reminder';
  const { data, error } = await sb.from('group_settings').select('value').eq('key', 'late_mode').maybeSingle();
  if (error) throw error;
  return data?.value === 'zero' ? 'zero' : 'reminder';
}

export async function setLateMode(value) {
  const row = { key: 'late_mode', value: value === 'zero' ? 'zero' : 'reminder' };
  const sb = await getSupabase();
  if (!sb) {
    const d = db();
    d.group_settings = [...d.group_settings.filter((s) => s.key !== row.key), row];
    saveSample(d);
    return;
  }
  const { error } = await sb.from('group_settings').upsert(row, { onConflict: 'key' });
  if (error) throw error;
}

// YÊU CẦU (KPI): tạo, phân quyền, khoá tài khoản KPI-MARK:83
export async function saveAccount({ email, full_name = '', type = 'member' }, adminId) {
  const clean = String(email).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw new Error('Địa chỉ email không hợp lệ.');
  const name = String(full_name).trim();
  const payload = { email: clean, full_name: name, invited_by: adminId, ...typeFields(type) };
  const sb = await getSupabase();
  if (!sb) {
    const d = db();
    const person = d.profiles.find((p) => p.email === clean);
    if (person) {
      assertKeepsAdmin(d.profiles, person, { is_admin: payload.is_admin, active: true });
      Object.assign(person, typeFields(type), { active: true }, name ? { full_name: name } : {});
    }
    const old = d.invites.find((i) => i.email === clean);
    if (old) Object.assign(old, payload);
    else d.invites.push({ id: uid(), created_at: new Date().toISOString(), ...payload });
    saveSample(d);
    return;
  }
  const { error } = await sb.from('invites').upsert(payload, { onConflict: 'email' });
  if (error) throw error;
}

export async function lockAccount(email) {
  const clean = String(email).trim().toLowerCase();
  const sb = await getSupabase();
  if (!sb) {
    const d = db();
    const person = d.profiles.find((p) => p.email === clean);
    if (person) {
      assertKeepsAdmin(d.profiles, person, { is_admin: person.is_admin, active: false });
      person.active = false;
    }
    d.invites = d.invites.filter((i) => i.email !== clean);
    saveSample(d);
    return;
  }
  const { error } = await sb.from('invites').delete().eq('email', clean);
  if (error) throw error;
  const { error: profileError } = await sb.from('profiles').update({ active: false }).eq('email', clean);
  if (profileError) throw profileError;
}

/** Đặt lại dữ liệu mẫu (dùng trong trang Tôi). */
export function resetSample() {
  sampleDb = makeSample();
  saveSample(sampleDb);
}

/* ---------------- Cảnh báo và thùng rác ---------------- */

/**
 * Đếm việc quá hạn và việc sắp đến hạn (≤ soonIso) của một danh sách đã tải.
 * Hàm thuần, test được bằng node: không phụ thuộc Supabase/localStorage.
 * @param {Array} tasks
 * @param {string} todayIso   'YYYY-MM-DD'
 * @param {string} soonIso    'YYYY-MM-DD' (thường là hôm nay + 2)
 * @returns {{over:number, soon:number, total:number}}
 */
export function countAlertsFromList(tasks, todayIso, soonIso) {
  const active = (tasks || []).filter(
    (t) => t && t.status !== 'done' && t.status !== 'cancelled' && !t.deleted_at
  );
  let over = 0;
  let soon = 0;
  for (const t of active) {
    if (!t.due_date) continue;
    const d = String(t.due_date).slice(0, 10);
    if (d < todayIso) over++;
    else if (d <= soonIso) soon++;
  }
  return { over, soon, total: over + soon };
}

/** Đếm cảnh báo của một thành viên: quá hạn và sắp đến hạn trong 2 ngày. */
export async function getTaskAlerts(userId) {
  const today = iso(new Date());
  const soonDate = new Date();
  soonDate.setDate(soonDate.getDate() + 2);
  const soonIso = iso(soonDate);
  // YÊU CẦU (KPI): đếm cả việc quá hạn từ tháng trước KPI-MARK:54
  const list = await listTasks({ assigneeId: userId });
  return countAlertsFromList(list, today, soonIso);
}

/** Xóa mềm: ghi deleted_at, giữ trong thùng rác 30 ngày (không xóa hẳn). */
export async function softDeleteTask(id) {
  return updateTask(id, { deleted_at: new Date().toISOString() });
}

/** Khôi phục một việc từ thùng rác. */
export async function restoreTask(id) {
  return updateTask(id, { deleted_at: null });
}

/**
 * Liệt kê việc đang nằm trong thùng rác (deleted_at trong 30 ngày gần nhất).
 * @param {string} [userId] lọc theo người phụ trách/người tạo; bỏ trống để lấy mọi thứ được phép.
 */
export async function listDeletedTasks(userId) {
  const sb = await getSupabase();
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  if (!sb) {
    return db().tasks.filter(
      (t) =>
        t.deleted_at &&
        String(t.deleted_at) >= cutoff &&
        (!userId || t.assignee_id === userId || t.created_by === userId)
    );
  }
  let q = sb.from('tasks').select('*').not('deleted_at', 'is', null).gte('deleted_at', cutoff);
  if (userId) q = q.or(`assignee_id.eq.${userId},created_by.eq.${userId}`);
  const { data, error } = await q.order('deleted_at', { ascending: false });
  if (error) throw error;
  return data || [];
}
