// YÊU CẦU (KPI2): quy tắc tên đăng nhập, mật khẩu, khóa tạm; khớp thiết kế email giả app.invalid. KPI2-MARK:30
export const FAKE_EMAIL_DOMAIN = 'app.invalid';
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 30;
export const PASSWORD_MIN = 8;
export const MAX_FAILS = 5;
export const LOCK_MS = 5 * 60 * 1000;
export const GENERIC_LOGIN_ERROR = 'Tên đăng nhập hoặc mật khẩu không đúng';
export const USERNAME_RULE_MESSAGE = 'Tên đăng nhập 3–30 ký tự: chữ thường không dấu, số, dấu chấm hoặc gạch dưới';

// Chữ thường, bỏ dấu tiếng Việt, bỏ khoảng trắng hai đầu.
export function normalizeUsername(raw) {
  return String(raw == null ? '' : raw)
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

// Hợp lệ: 3–30 ký tự, chỉ gồm a-z, 0-9, dấu chấm, gạch dưới (KHÔNG có gạch nối).
// Trả về { ok, value, error }.
export function validateUsername(raw) {
  const value = normalizeUsername(raw);
  const ok = value.length >= USERNAME_MIN && value.length <= USERNAME_MAX && /^[a-z0-9._]+$/.test(value);
  return { ok: ok, value: value, error: ok ? '' : USERNAME_RULE_MESSAGE };
}

// Email giả của tài khoản theo MÃ tài khoản (không theo tên đăng nhập): <mã>@app.invalid.
export function accountEmail(accountId) {
  const id = typeof accountId === 'string' ? accountId.trim() : '';
  return id ? id + '@' + FAKE_EMAIL_DOMAIN : null;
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

// Trạng thái khóa tạm: { fails: số lần sai liên tiếp, lockedUntil: mốc thời gian (ms) hoặc 0 }.
export function newLoginState() {
  return { fails: 0, lockedUntil: 0 };
}

// Chuẩn hóa trạng thái; hết hạn khóa thì đếm lại từ đầu.
function normalizeState(state, now) {
  const s = state && typeof state === 'object' ? state : newLoginState();
  const lockedUntil = Number(s.lockedUntil) || 0;
  if (lockedUntil && lockedUntil <= now) return newLoginState();
  return { fails: Number(s.fails) || 0, lockedUntil: lockedUntil };
}

// Số mili giây còn bị khóa (0 nếu không bị khóa).
export function lockRemainingMs(state, now) {
  const t = typeof now === 'number' ? now : Date.now();
  const s = normalizeState(state, t);
  return s.lockedUntil > t ? s.lockedUntil - t : 0;
}

// Ghi nhận một lần đăng nhập sai, trả về trạng thái mới (không sửa trạng thái cũ).
// Đang bị khóa thì giữ nguyên mốc khóa.
export function registerLoginFailure(state, now) {
  const t = typeof now === 'number' ? now : Date.now();
  const s = normalizeState(state, t);
  if (s.lockedUntil > t) return s;
  const fails = s.fails + 1;
  return fails >= MAX_FAILS ? { fails: fails, lockedUntil: t + LOCK_MS } : { fails: fails, lockedUntil: 0 };
}

// Đăng nhập đúng thì xóa bộ đếm.
export function registerLoginSuccess() {
  return newLoginState();
}
