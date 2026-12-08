// YÊU CẦU (KPI): hồ sơ chưa kích hoạt phải ở trạng thái chờ cấp quyền KPI-MARK:36
export function resolveAccess(row) {
  // YÊU CẦU (NC): tài khoản bị khóa không vào được NC-MARK:27
  if (row && row.active !== false && row.disabled !== true) return { profile: row, pending: false };
  return { profile: null, pending: true };
}
