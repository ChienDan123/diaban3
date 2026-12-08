// YÊU CẦU (KPI): quyền sửa và nạp mục danh mục vào biểu mẫu KPI-MARK:56
export const canEditItem = (item, userId, isManager) =>
  Boolean(isManager) || (item.scope === 'personal' && item.owner_id === userId);

export function toForm(item) {
  const r = item.recurrence || {};
  return {
    name: item.name,
    product_label: item.product_label || '',
    base_points: item.base_points,
    unit_label: item.unit_label || 'lần',
    default_qty: item.default_qty || 1,
    freq: r.freq || 'none',
    day: r.freq === 'weekly' ? r.weekdays?.[0] || 1 : r.day_of_month || 1
  };
}
