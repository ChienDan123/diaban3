// YÊU CẦU (KPI2): quy tắc tên đăng nhập, mật khẩu, khóa tạm khi nhập sai. KPI2-MARK:30
export const EMAIL_DOMAIN = 'kpi.local';
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 30;
export const PASSWORD_MIN = 8;
export const MAX_FAILED_ATTEMPTS = 5;
export const LOCK_DURATION_MS = 5 * 60 * 1000;

// Chữ thường, bỏ dấu tiếng Việt, bỏ khoảng trắng hai đầu.
export function normalizeUsername(raw) {
  return String(raw == null ? '' : raw)
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

// Hợp lệ: 3–30 ký tự, chỉ gồm a-z, 0-9, dấu chấm, gạch dưới, gạch nối.
export function isValidUsername(raw) {
  const name = normalizeUsername(raw);
  if (name.length < USERNAME_MIN || name.length > USERNAME_MAX) return false;
  return /^[a-z0-9._-]+$/.test(name);
}

// Trả về email giả dạng <tên>@kpi.local, hoặc null nếu tên không hợp lệ.
export function usernameToEmail(raw) {
  if (!isValidUsername(raw)) return null;
  return normalizeUsername(raw) + '@' + EMAIL_DOMAIN;
}

// Mật khẩu: tối thiểu 8 ký tự, có chữ hoa, chữ thường, số, ký tự đặc biệt, không trùng tên đăng nhập.
// Trả về { ok: boolean, errors: string[] } (thông báo tiếng Việt).
export function validatePassword(password, username) {
  const pw = String(password == null ? '' : password);
  const errors = [];
  if (pw.length < PASSWORD_MIN) errors.push('Mật khẩu tối thiểu ' + PASSWORD_MIN + ' ký tự');
  if (!/[A-Z]/.test(pw)) errors.push('Cần có ít nhất một chữ hoa');
  if (!/[a-z]/.test(pw)) errors.push('Cần có ít nhất một chữ thường');
  if (!/[0-9]/.test(pw)) errors.push('Cần có ít nhất một chữ số');
  if (!/[^A-Za-z0-9]/.test(pw)) errors.push('Cần có ít nhất một ký tự đặc biệt');
  const name = normalizeUsername(username);
  if (name && normalizeUsername(pw) === name) errors.push('Mật khẩu không được trùng tên đăng nhập');
  return { ok: errors.length === 0, errors: errors };
}

// Trạng thái khóa tạm: { count: số lần sai liên tiếp, lockedUntil: mốc thời gian (ms) hoặc 0 }.
export function newLockState() {
  return { count: 0, lockedUntil: 0 };
}

// Số mili giây còn bị khóa (0 nếu không bị khóa).
export function lockRemainingMs(state, now) {
  const t = typeof now === 'number' ? now : Date.now();
  const until = state && state.lockedUntil ? state.lockedUntil : 0;
  return until > t ? until - t : 0;
}

// Ghi nhận một lần đăng nhập sai, trả về trạng thái mới (không sửa trạng thái cũ).
export function registerFailure(state, now) {
  const t = typeof now === 'number' ? now : Date.now();
  const prev = state || newLockState();
  // Hết thời gian khóa thì đếm lại từ đầu.
  const base = prev.lockedUntil && prev.lockedUntil <= t ? newLockState() : prev;
  const count = base.count + 1;
  if (count >= MAX_FAILED_ATTEMPTS) {
    return { count: 0, lockedUntil: t + LOCK_DURATION_MS };
  }
  return { count: count, lockedUntil: base.lockedUntil || 0 };
}

// Đăng nhập đúng thì xóa bộ đếm.
export function registerSuccess() {
  return newLockState();
}
