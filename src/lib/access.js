// YÊU CẦU (KPI): hồ sơ chưa kích hoạt phải ở trạng thái chờ cấp quyền KPI-MARK:36
export function resolveAccess(row) {
  if (row && row.active !== false) return { profile: row, pending: false };
  return { profile: null, pending: true };
}
