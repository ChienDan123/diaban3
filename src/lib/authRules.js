// YÊU CẦU (KPI2): quy tắc tên đăng nhập, mật khẩu và khóa tạm khi nhập sai (hàm thuần), khớp Edge Function. KPI2-MARK:30
export const FAKE_EMAIL_DOMAIN = 'app.invalid';
export const GENERIC_LOGIN_ERROR = 'Tên đăng nhập hoặc mật khẩu không đúng';
export const MAX_FAILS = 5;
export const LOCK_MS = 5 * 60 * 1000;

// Chữ thường, không dấu, bỏ khoảng trắng hai đầu
export function normalizeUsername(raw) {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function validateUsername(raw) {
  const value = normalizeUsername(raw);
  if (value.length < 3 || value.length > 30) {
    return { ok: false, value, error: 'Tên đăng nhập phải từ 3 đến 30 ký tự.' };
  }
  if (!/^[a-z0-9._]+$/.test(value)) {
    return { ok: false, value, error: 'Tên đăng nhập chỉ gồm chữ không dấu, số, dấu chấm, gạch dưới.' };
  }
  return { ok: true, value, error: '' };
}

export function validatePassword(password, username = '') {
  const pw = String(password ?? '');
  const errors = [];
  if (pw.length < 8) errors.push('Tối thiểu 8 ký tự.');
  if (!/[A-Z]/.test(pw)) errors.push('Cần có chữ hoa.');
  if (!/[a-z]/.test(pw)) errors.push('Cần có chữ thường.');
  if (!/[0-9]/.test(pw)) errors.push('Cần có chữ số.');
  if (!/[^A-Za-z0-9]/.test(pw)) errors.push('Cần có ký tự đặc biệt.');
  const u = normalizeUsername(username);
  if (u && pw.toLowerCase() === u) errors.push('Mật khẩu không được trùng tên đăng nhập.');
  return { ok: errors.length === 0, errors };
}

// Trạng thái khóa: { fails, lockedUntil }. Chỉ là lớp giao diện; chống dò mật khẩu thật do Supabase.
export function newLoginState() {
  return { fails: 0, lockedUntil: 0 };
}

export function lockRemainingMs(state, now = Date.now()) {
  return Math.max(0, (state?.lockedUntil || 0) - now);
}

export function registerLoginFailure(state, now = Date.now()) {
  const s = state || newLoginState();
  if (lockRemainingMs(s, now) > 0) return { ...s };
  const base = s.lockedUntil && s.lockedUntil <= now ? 0 : s.fails || 0;
  const fails = base + 1;
  if (fails >= MAX_FAILS) return { fails: 0, lockedUntil: now + LOCK_MS };
  return { fails, lockedUntil: 0 };
}

THAY BẰNG:

```js
// YÊU CẦU (KPI2): quy tắc tên đăng nhập, mật khẩu và khóa tạm khi nhập sai (hàm thuần). KPI2-MARK:30
export const FAKE_EMAIL_DOMAIN = 'kpi.local';
export const GENERIC_LOGIN_ERROR = 'Tên đăng nhập hoặc mật khẩu không đúng';
export const MAX_FAILS = 5;
export const LOCK_MS = 5 * 60 * 1000;

// Chữ thường, không dấu, bỏ khoảng trắng hai đầu
export function normalizeUsername(raw) {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function validateUsername(raw) {
  const value = normalizeUsername(raw);
  if (value.length < 3 || value.length > 30) {
    return { ok: false, value, error: 'Tên đăng nhập phải từ 3 đến 30 ký tự.' };
  }
  if (!/^[a-z0-9._-]+$/.test(value)) {
    return { ok: false, value, error: 'Tên đăng nhập chỉ gồm chữ không dấu, số, dấu chấm, gạch dưới, gạch ngang.' };
  }
  return { ok: true, value, error: '' };
}

export function usernameToEmail(raw) {
  const v = validateUsername(raw);
  return v.ok ? `${v.value}@${FAKE_EMAIL_DOMAIN}` : null;
}

export function validatePassword(password, username = '') {
  const pw = String(password ?? '');
  const errors = [];
  if (pw.length < 8) errors.push('Tối thiểu 8 ký tự.');
  if (!/[A-Z]/.test(pw)) errors.push('Cần có chữ hoa.');
  if (!/[a-z]/.test(pw)) errors.push('Cần có chữ thường.');
  if (!/[0-9]/.test(pw)) errors.push('Cần có chữ số.');
  if (!/[^A-Za-z0-9]/.test(pw)) errors.push('Cần có ký tự đặc biệt.');
  const u = normalizeUsername(username);
  if (u && pw.toLowerCase() === u) errors.push('Mật khẩu không được trùng tên đăng nhập.');
  return { ok: errors.length === 0, errors };
}

// Trạng thái khóa: { fails, lockedUntil }. Chỉ là lớp giao diện; chống dò mật khẩu thật do Supabase.
export function newLoginState() {
  return { fails: 0, lockedUntil: 0 };
}

export function lockRemainingMs(state, now = Date.now()) {
  return Math.max(0, (state?.lockedUntil || 0) - now);
}

export function registerLoginFailure(state, now = Date.now()) {
  const s = state || newLoginState();
  if (lockRemainingMs(s, now) > 0) return { ...s };
  const base = s.lockedUntil && s.lockedUntil <= now ? 0 : s.fails || 0;
  const fails = base + 1;
  if (fails >= MAX_FAILS) return { fails: 0, lockedUntil: now + LOCK_MS };
  return { fails, lockedUntil: 0 };
}
