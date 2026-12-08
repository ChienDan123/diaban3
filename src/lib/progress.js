// YÊU CẦU (NC): hàm thuần cho kế hoạch, báo cáo tiến độ, thống kê, cảnh báo (không phụ thuộc React/Supabase) NC-MARK:42
import { buildSchedule, toDayNumber, fromDayNumber, weekdayOf, DEFAULT_WORKDAYS } from './schedule.js';

const DAY = 86400000;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export const STATUS_LABEL = {
  on_track: 'Đúng tiến độ',
  ahead: 'Vượt tiến độ',
  behind: 'Chậm tiến độ',
  overdue: 'Quá hạn',
  done: 'Đã đủ chỉ tiêu'
};

export const isOpenTask = (t) =>
  Boolean(t) && t.status !== 'done' && t.status !== 'cancelled' && !t.deleted_at && ISO.test(String(t.due_date || '').slice(0, 10));

// YÊU CẦU (KPI2): nhãn nhanh gồm nhãn hay dùng của mình và vài nhãn có sẵn KPI2-MARK:51
const DEFAULT_TAGS = ['phối-hợp', 'phát-sinh', 'chờ-phản-hồi'];

export function quickTags(logs, limit = 8) {
  const count = new Map();
  for (const l of logs || []) {
    if (l.deleted_at) continue;
    for (const t of l.tags || []) count.set(t, (count.get(t) || 0) + 1);
  }
  const used = [...count].sort((a, b) => b[1] - a[1]).map(([t]) => t);
  return [...new Set([...used, ...DEFAULT_TAGS])].slice(0, limit);
}

export function addTag(note, tag) {
  const text = String(note || '').trim();
  if (parseTags(text).includes(tag)) return text;
  return text ? `${text} #${tag}` : `#${tag}`;
}

/** Thẻ #từ-khóa trong ghi chú, chữ thường, không trùng. */
export function parseTags(note) {
  const found = new Set();
  for (const m of String(note || '').matchAll(/#([^\s#.,;:!?()]+)/g)) found.add(m[1].toLowerCase());
  return [...found];
}

export function normalizeSettings(raw = {}) {
  const days = Array.isArray(raw.workdays)
    ? [...new Set(raw.workdays.map(Number).filter((n) => n >= 1 && n <= 7))].sort((a, b) => a - b)
    : [];
  const holidays = [];
  for (const h of Array.isArray(raw.holidays) ? raw.holidays : []) {
    try {
      toDayNumber(h);
      holidays.push(String(h));
    } catch (e) {}
  }
  return { workdays: days.length ? days : DEFAULT_WORKDAYS.slice(), holidays: [...new Set(holidays)].sort() };
}

/** Khoảng kỳ chứa ngày date: tuần (thứ Hai–Chủ nhật) hoặc tháng. */
export function periodRange(type, date) {
  if (type === 'week') {
    const monday = toDayNumber(date) - (weekdayOf(toDayNumber(date)) - 1);
    return { start: fromDayNumber(monday), end: fromDayNumber(monday + 6) };
  }
  toDayNumber(date);
  const [y, m] = String(date).split('-').map(Number);
  return {
    start: `${y}-${String(m).padStart(2, '0')}-01`,
    end: fromDayNumber(Math.round(Date.UTC(y, m, 1) / DAY) - 1)
  };
}

export function previousRange(type, start) {
  if (type === 'week') return periodRange('week', fromDayNumber(toDayNumber(start) - 7));
  return periodRange('month', fromDayNumber(toDayNumber(start) - 1));
}

export function nextRange(type, end) {
  return periodRange(type, fromDayNumber(toDayNumber(end) + 1));
}

/** Hạn của mục khi sao chép sang kỳ mới: cuối kỳ giữ cuối kỳ, còn lại dịch cùng số ngày và kẹp trong kỳ. */
export function shiftDeadline(deadline, from, to) {
  if (!deadline || deadline === from.end) return to.end;
  const moved = fromDayNumber(toDayNumber(deadline) + (toDayNumber(to.start) - toDayNumber(from.start)));
  if (moved > to.end) return to.end;
  return moved < to.start ? to.start : moved;
}

export function taskStart(task) {
  const due = String(task.due_date || '').slice(0, 10);
  let start = String(task.created_at || task.period_month || due).slice(0, 10);
  if (!ISO.test(start)) start = due;
  return start > due ? due : start;
}

/** Lịch chia ngày của một đầu việc từ các báo cáo đã có. Phần đã làm chưa có báo cáo tính vào ngày bắt đầu. */
export function scheduleForTask(task, logs, today, cfg = {}) {
  const deadline = String(task.due_date || '').slice(0, 10);
  if (!ISO.test(deadline)) return null;
  // YÊU CẦU (KPI2): ngày bắt đầu và ngày làm việc riêng của đầu việc KPI2-MARK:52
  const base = taskStart(task);
  const own = String(task.start_date || '').slice(0, 10);
  const start = ISO.test(own) && own <= deadline ? own : base;
  const workdays = Array.isArray(task.workdays) && task.workdays.length ? task.workdays : cfg.workdays;
  const doneByDate = {};
  let logged = 0;
  for (const l of logs || []) {
    if (l.task_id !== task.id || l.deleted_at) continue;
    const d = String(l.log_date).slice(0, 10);
    const q = Math.max(0, Math.floor(Number(l.qty) || 0));
    doneByDate[d] = (doneByDate[d] || 0) + q;
    logged += q;
  }
  const missing = Math.max(0, (Number(task.done_qty) || 0) - logged);
  const first = base < start ? base : start;
  if (missing > 0) doneByDate[first] = (doneByDate[first] || 0) + missing;
  return buildSchedule({
    total: task.planned_qty, doneByDate, startDate: start, deadline, today, workdays, holidays: cfg.holidays
  });
}

// YÊU CẦU (KPI2): xem trước theo ngày bắt đầu và ngày làm việc riêng KPI2-MARK:52
export function previewSchedule({ target, deadline, range, today, cfg = {}, startDate, workdays }) {
  const end = deadline || range.end;
  const begin = startDate || range.start;
  const day = today < begin ? begin : today > end ? end : today;
  return buildSchedule({
    total: target, doneByDate: {}, startDate: begin, deadline: end, today: day,
    workdays: workdays && workdays.length ? workdays : cfg.workdays, holidays: cfg.holidays
  });
}

/** Cảnh báo: quá hạn, đang chậm, hôm nay chưa báo cáo. */
export function buildAlerts({ tasks, logs, today, cfg = {} }) {
  const out = [];
  for (const t of tasks || []) {
    if (!isOpenTask(t)) continue;
    const s = scheduleForTask(t, logs, today, cfg);
    if (!s) continue;
    const base = { taskId: t.id, userId: t.assignee_id, title: t.title };
    if (s.status === 'overdue') {
      out.push({ ...base, type: 'overdue', text: `Quá hạn, còn thiếu ${s.shortQty}` });
      continue;
    }
    if (s.status === 'behind') out.push({ ...base, type: 'behind', text: `Đang chậm so với kế hoạch, hôm nay cần ${s.todayTarget}` });
    if (s.todayTarget > 0 && s.todayDone === 0) out.push({ ...base, type: 'no_report', text: 'Hôm nay chưa báo cáo' });
  }
  return out;
}

/** Phần cập nhật đầu việc khi bỏ một báo cáo đã tính `qty`. */
export function revertPatch(task, qty) {
  const planned = Number(task.planned_qty) || 0;
  const done = Math.max(0, (Number(task.done_qty) || 0) - Math.max(0, Number(qty) || 0));
  const late = Math.min(Number(task.late_qty) || 0, done);
  const status = task.status === 'cancelled' ? 'cancelled' : planned > 0 && done >= planned ? 'done' : done > 0 ? 'in_progress' : 'planned';
  return { done_qty: done, late_qty: late, on_time_qty: done - late, status, completed_at: status === 'done' ? task.completed_at || null : null };
}

export function filterLogs(logs, f = {}) {
  const text = String(f.text || '').trim().toLowerCase();
  const tag = String(f.tag || '').replace(/^#/, '').trim().toLowerCase();
  return (logs || []).filter((l) => {
    if (l.deleted_at) return false;
    const d = String(l.log_date).slice(0, 10);
    if (f.userId && l.user_id !== f.userId) return false;
    if (f.taskId && l.task_id !== f.taskId) return false;
    if (f.from && d < f.from) return false;
    if (f.to && d > f.to) return false;
    if (tag && !(l.tags || []).includes(tag)) return false;
    if (text && !String(l.note || '').toLowerCase().includes(text)) return false;
    return true;
  });
}

export function aggregate(logs, unit = 'day') {
  const map = new Map();
  for (const l of logs || []) {
    const d = String(l.log_date).slice(0, 10);
    let key = d;
    if (unit === 'week') {
      const n = toDayNumber(d);
      key = fromDayNumber(n - (weekdayOf(n) - 1));
    } else if (unit === 'month') key = d.slice(0, 7);
    map.set(key, (map.get(key) || 0) + (Number(l.qty) || 0));
  }
  return [...map].map(([key, qty]) => ({ key, qty })).sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

export function exportRows(logs, { taskTitle = () => '', userName = () => '' } = {}) {
  return [
    ['Ngày', 'Người báo cáo', 'Đầu việc', 'Số lượng', 'Ghi chú', 'Thẻ'],
    ...(logs || []).map((l) => [String(l.log_date).slice(0, 10), userName(l.user_id), taskTitle(l.task_id), Number(l.qty) || 0, l.note || '', (l.tags || []).join(' ')])
  ];
}

/** Sửa hoặc xóa báo cáo của chính mình trong 7 ngày. */
export function canEditLog(log, userId, now = Date.now()) {
  if (!log || log.deleted_at || log.user_id !== userId) return false;
  const created = new Date(log.created_at).getTime();
  return Number.isFinite(created) && now - created <= 7 * DAY;
}

export function taskRowFor({ item, ownerId, qty, dueDate, note = '', createdBy, startDate, workdays }) {
  const n = Math.max(1, Math.floor(Number(qty) || 1));
  return {
    // YÊU CẦU (KPI2): chỉ ghi khi người dùng chọn KPI2-MARK:52
    ...(startDate ? { start_date: startDate } : {}),
    ...(workdays && workdays.length ? { workdays } : {}),
    catalog_item_id: item.id, title: item.name, product_label: item.product_label || '',
    base_points: item.base_points, planned_qty: n, done_qty: 0, on_time_qty: 0, late_qty: 0,
    assignee_id: ownerId, assigned_by: null, created_by: createdBy || ownerId,
    period_month: `${String(dueDate).slice(0, 7)}-01`, due_date: dueDate, status: 'planned',
    quality_level: 'ok', rework_count: 0, reminder_count: 0, note,
    source: 'self', template_id: null, deleted_at: null, completed_at: null
  };
}
