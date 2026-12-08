// YÊU CẦU (KPI): nhãn, lọc tuần, sửa việc, việc phát sinh (hàm thuần) KPI-MARK:59
import { localDate, periodOf } from './taskActions.js';

const STATUS_LABELS = { planned: 'Chưa bắt đầu', in_progress: 'Đang làm', done: 'Hoàn thành', cancelled: 'Đã hủy' };

export const statusLabel = (status) => STATUS_LABELS[status] || status;
export const weekOfMonth = (date) => Math.floor((Number(String(date).slice(8, 10)) - 1) / 7) + 1;
export const isLocked = (task, isManager) => task.source === 'assigned' && !isManager;
export const needsAck = (t) =>
  t.source === 'assigned' && !t.acknowledged_at && !t.deleted_at && t.status !== 'done' && t.status !== 'cancelled';

export function buildEditPatch(task, form, locked) {
  const base = { note: form.note, quality_level: form.quality_level === 'exceed' ? 'exceed' : 'ok' };
  if (locked) return base;
  const planned = Math.max(1, Math.floor(Number(form.planned_qty) || 1));
  const done = Math.min(Number(task.done_qty) || 0, planned);
  const late = Math.min(Number(task.late_qty) || 0, done);
  const due = form.due_date || task.due_date || localDate();
  let status = done >= planned ? 'done' : done > 0 ? 'in_progress' : 'planned';
  if (task.status === 'cancelled') status = 'cancelled';
  return {
    ...base,
    title: form.title.trim() || task.title,
    planned_qty: planned,
    done_qty: done,
    late_qty: late,
    on_time_qty: done - late,
    due_date: due,
    period_month: periodOf(due),
    status,
    completed_at: status === 'done' ? task.completed_at || new Date().toISOString() : null
  };
}

export function requestToTask(item) {
  const request = item.request || {};
  const due = request.due_date || localDate();
  return {
    catalog_item_id: item.id, title: item.name, product_label: item.product_label || '',
    base_points: item.base_points, planned_qty: Math.max(1, Number(request.qty) || 1),
    done_qty: 0, on_time_qty: 0, late_qty: 0,
    assignee_id: item.owner_id, assigned_by: null, created_by: item.owner_id,
    period_month: periodOf(due), due_date: due, status: 'planned',
    quality_level: 'ok', rework_count: 0, reminder_count: 0, note: request.note || '',
    source: 'self', template_id: null, deleted_at: null, completed_at: null
  };
}
