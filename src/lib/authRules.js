// YÊU CẦU (KPI2): quy tắc đăng nhập thuần, không phụ thuộc React/Supabase KPI2-MARK:30
export const FAKE_EMAIL_DOMAIN = 'app.invalid';
export const LOCK_MAX_FAILS = 5;
export const LOCK_MS = 5 * 60 * 1000;
export const GENERIC_LOGIN_ERROR = 'Tên đăng nhập hoặc mật khẩu không đúng';
// YÊU CẦU (KPI2): thông báo quy tắc tên đăng nhập, cùng nội dung với Edge Function admin-user; gate.js dùng KPI2-MARK:38
export const USERNAME_RULE_MESSAGE = 'Tên đăng nhập 3–30 ký tự: chữ thường không dấu, số, dấu chấm hoặc gạch dưới.';

// YÊU CẦU (KPI2): chuẩn hóa tên đăng nhập: chữ thường, không dấu KPI2-MARK:31
export function normalizeUsername(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

// YÊU CẦU (KPI2): tên đăng nhập 3-30 ký tự, chỉ chữ thường/số/. _ (khớp Edge Function change-username, không có gạch ngang) KPI2-MARK:32
export function validateUsername(raw) {
  const value = normalizeUsername(raw);
  if (value.length < 3 || value.length > 30) {
    return { ok: false, value, error: 'Tên đăng nhập dài từ 3 đến 30 ký tự' };
  }
  if (!/^[a-z0-9._]+$/.test(value)) {
    return {
      ok: false,
      value,
      error: 'Tên đăng nhập chỉ gồm chữ không dấu, số, dấu chấm, gạch dưới',
    };
  }
  return { ok: true, value, error: '' };
}

// YÊU CẦU (KPI2): email giả dựng từ mã tài khoản (không dùng tên đăng nhập), khớp bootstrap-admin và admin-user KPI2-MARK:33
export function accountEmail(accountId) {
  const id = String(accountId == null ? '' : accountId).trim();
  return id ? `${id}@${FAKE_EMAIL_DOMAIN}` : null;
}

// YÊU CẦU (KPI2): mật khẩu mới tối thiểu 8, hoa, thường, số, ký tự đặc biệt, khác tên đăng nhập KPI2-MARK:34
export function validatePassword(pw, username) {
  const s = typeof pw === 'string' ? pw : '';
  const errors = [];
  if (s.length < 8) errors.push('Tối thiểu 8 ký tự');
  if (!/\p{Lu}/u.test(s)) errors.push('Cần có chữ hoa');
  if (!/\p{Ll}/u.test(s)) errors.push('Cần có chữ thường');
  if (!/[0-9]/.test(s)) errors.push('Cần có chữ số');
  if (!/[^\p{L}\p{N}]/u.test(s)) errors.push('Cần có ký tự đặc biệt');
  const u = normalizeUsername(username || '');
  if (u && normalizeUsername(s) === u) errors.push('Không được trùng tên đăng nhập');
  return { ok: errors.length === 0, errors };
}

// YÊU CẦU (KPI2): khóa tạm 5 phút sau 5 lần sai liên tiếp (trạng thái thuần, nơi lưu do giao diện quyết định) KPI2-MARK:35
export function newLockState() {
  return { fails: 0, lockedUntil: 0 };
}

export function lockRemainingMs(state, now) {
  const until = (state && Number(state.lockedUntil)) || 0;
  return Math.max(0, until - now);
}

export function isLocked(state, now) {
  return lockRemainingMs(state, now) > 0;
}

export function recordFailure(state, now) {
  const base = state || newLockState();
  if (lockRemainingMs(base, now) > 0) {
    return { fails: Number(base.fails) || 0, lockedUntil: base.lockedUntil };
  }
  const fails = (Number(base.fails) || 0) + 1;
  if (fails >= LOCK_MAX_FAILS) return { fails: 0, lockedUntil: now + LOCK_MS };
  return { fails, lockedUntil: 0 };
}

export function recordSuccess() {
  return newLockState();
}

// YÊU CẦU (KPI2): tên mà các test và giao diện khác đang dùng, cùng hành vi với các hàm trên KPI2-MARK:37
export const MAX_FAILS = LOCK_MAX_FAILS;
export const newLoginState = newLockState;
export const registerLoginFailure = recordFailure;
export const registerLoginSuccess = recordSuccess;
