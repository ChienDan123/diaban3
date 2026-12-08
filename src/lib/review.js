// YÊU CẦU (KPI): danh sách việc để quản lý rà soát KPI-MARK:61
export function reviewList(tasks, memberId, today, month = today.slice(0, 7)) {
  return (tasks || [])
    .filter((t) => t.assignee_id === memberId && !t.deleted_at && t.status !== 'cancelled')
    .map((t) => ({ ...t, late: t.status !== 'done' && Boolean(t.due_date) && String(t.due_date).slice(0, 10) < today }))
    .filter((t) => t.late || String(t.period_month || '').slice(0, 7) === month)
    .sort((a, b) => Number(b.late) - Number(a.late) || String(a.due_date).localeCompare(String(b.due_date)));
}

export const reviewPatch = (task, field, delta) => ({ [field]: Math.max(0, (Number(task[field]) || 0) + delta) });
