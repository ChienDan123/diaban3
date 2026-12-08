// YÊU CẦU (KPI): tính đúng số lượng đúng hạn và trễ hạn KPI-MARK:43
export function localDate(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const periodOf = (date) => `${String(date).slice(0, 7)}-01`;

export function progressPatch(task, add, now = new Date()) {
  const planned = Number(task.planned_qty) || 0;
  const done = Number(task.done_qty) || 0;
  const step = Math.max(0, Math.min(Number(add) || 0, planned - done));
  const isLate = Boolean(task.due_date) && localDate(now) > String(task.due_date).slice(0, 10);
  const next = done + step;
  const late = (Number(task.late_qty) || 0) + (isLate ? step : 0);
  const finished = next >= planned;
  return {
    done_qty: next,
    late_qty: late,
    on_time_qty: Math.max(0, next - late),
    status: finished ? 'done' : 'in_progress',
    completed_at: finished ? now.toISOString() : null
  };
}

export const completePatch = (task, now = new Date()) => progressPatch(task, Infinity, now);
