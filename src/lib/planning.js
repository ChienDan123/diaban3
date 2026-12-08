// YÊU CẦU (KPI): giao việc, ma trận tuần, lặp lại (hàm thuần) KPI-MARK:63
import { periodOf } from './taskActions.js';

export function buildAssignRows({ item, memberIds, qty, dueDate, note = '', managerId }) {
  return memberIds.map((id) => ({
    catalog_item_id: item.id, title: item.name, product_label: item.product_label || '',
    base_points: item.base_points, planned_qty: Math.max(1, Math.floor(Number(qty) || 1)),
    done_qty: 0, on_time_qty: 0, late_qty: 0,
    assignee_id: id, assigned_by: managerId, created_by: managerId,
    period_month: periodOf(dueDate), due_date: dueDate, status: 'planned',
    quality_level: 'ok', rework_count: 0, reminder_count: 0, note,
    source: 'assigned', template_id: null, deleted_at: null, completed_at: null
  }));
}

export function weeklyMatrix(members, tasks, month) {
  const key = String(month).slice(0, 7);
  return (members || []).map((member) => {
    const weeks = [0, 1, 2, 3, 4].map(() => ({ done: 0, planned: 0 }));
    for (const t of tasks || []) {
      const due = String(t.due_date || '');
      if (t.assignee_id !== member.id || t.deleted_at || t.status === 'cancelled' || due.slice(0, 7) !== key) continue;
      const week = weeks[Math.floor((Number(due.slice(8, 10)) - 1) / 7)];
      week.done += Number(t.done_qty) || 0;
      week.planned += Number(t.planned_qty) || 0;
    }
    const done = weeks.reduce((s, w) => s + w.done, 0);
    const planned = weeks.reduce((s, w) => s + w.planned, 0);
    return { member, weeks, rate: planned ? Math.round((done / planned) * 100) : 0 };
  });
}

export function buildRecurrence({ freq, day } = {}) {
  const n = Math.max(1, Math.floor(Number(day) || 1));
  if (freq === 'weekly') return { freq, interval: 1, weekdays: [Math.min(7, n)] };
  if (freq === 'monthly') return { freq, interval: 1, day_of_month: Math.min(31, n) };
  return null;
}

const running = new Map();
export function ensureRecurring(api, userId, month) {
  const key = `${userId}|${month}`;
  if (!running.has(key)) {
    const job = (async () => {
      const items = await api.listCatalog('personal', { userId });
      for (const item of items) {
        if (item.recurrence && item.status === 'approved') await api.generateRecurring(item, userId, month);
      }
    })().finally(() => running.delete(key));
    running.set(key, job);
  }
  return running.get(key);
}
