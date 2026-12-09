Dán thành file mới. Dùng các trường của `progress_logs` theo yêu cầu: `user_id, task_id, log_date, qty, note, tags`.

```js
// YÊU CẦU (KPI2): Thống kê báo cáo tiến độ theo người, tuần, tháng, nhãn; tìm trong ghi chú KPI2-MARK:52
export function weekStart(dateStr) {
  const [y, m, d] = String(dateStr).slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = (dt.getUTCDay() + 6) % 7; // thứ Hai = 0
  dt.setUTCDate(dt.getUTCDate() - dow);
  return dt.toISOString().slice(0, 10);
}

export function monthKey(dateStr) {
  return String(dateStr).slice(0, 7);
}

export function foldText(s) {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export function aggregateLogs(logs, groupBy) {
  const map = new Map();
  const add = (key, qty) => {
    const cur = map.get(key) || { key, qty: 0, count: 0 };
    cur.qty += qty;
    cur.count += 1;
    map.set(key, cur);
  };
  for (const l of Array.isArray(logs) ? logs : []) {
    const qty = Number(l.qty) || 0;
    if (groupBy === 'user') add(l.user_id ?? '', qty);
    else if (groupBy === 'task') add(l.task_id ?? '', qty);
    else if (groupBy === 'week') add(weekStart(l.log_date), qty);
    else if (groupBy === 'month') add(monthKey(l.log_date), qty);
    else if (groupBy === 'tag') {
      const tags = Array.isArray(l.tags) && l.tags.length ? l.tags : ['(không nhãn)'];
      for (const t of tags) add(t, qty);
    }
  }
  const rows = [...map.values()];
  if (groupBy === 'week' || groupBy === 'month') {
    return rows.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  }
  return rows.sort((a, b) => b.qty - a.qty || String(a.key).localeCompare(String(b.key)));
}

export function searchLogs(logs, keyword) {
  const k = foldText(keyword).trim();
  const list = Array.isArray(logs) ? logs : [];
  if (!k) return list;
  return list.filter((l) => foldText(l.note).includes(k));
}
