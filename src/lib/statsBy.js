// YÊU CẦU (KPI2): gom số lượng báo cáo theo người và theo nhãn (hàm thuần, không phụ thuộc React/Supabase). KPI2-MARK:58

export const NO_TAG = '(không nhãn)';

const qtyOf = (l) => Math.max(0, Number(l && l.qty) || 0);

/**
 * Gom báo cáo theo 'user' hoặc 'tag'.
 * Một báo cáo có nhiều nhãn thì số lượng được tính vào từng nhãn; báo cáo không nhãn vào NO_TAG.
 * Trả mảng { key, label, qty, count } xếp theo số lượng giảm dần.
 */
export function summarizeBy(logs, by, { nameOf } = {}) {
  const map = new Map();
  const add = (key, label, qty) => {
    const cur = map.get(key) || { key, label, qty: 0, count: 0 };
    cur.qty += qty;
    cur.count += 1;
    map.set(key, cur);
  };
  for (const l of logs || []) {
    if (!l || l.deleted_at) continue;
    const qty = qtyOf(l);
    if (by === 'user') {
      const id = l.user_id || '';
      add(id, typeof nameOf === 'function' ? nameOf(id) : id, qty);
    } else if (by === 'tag') {
      const tags = Array.isArray(l.tags) && l.tags.length ? [...new Set(l.tags.map(String))] : [NO_TAG];
      for (const t of tags) add(t, t === NO_TAG ? NO_TAG : `#${t}`, qty);
    }
  }
  return [...map.values()].sort((a, b) => b.qty - a.qty || String(a.label).localeCompare(String(b.label), 'vi'));
}
