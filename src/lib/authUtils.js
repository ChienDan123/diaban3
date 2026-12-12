// YÊU CẦU (KPI2): Chuẩn hóa tên đăng nhập, kiểm tra mật khẩu, khóa tạm khi sai liên tiếp KPI2-MARK:30
export const EMAIL_DOMAIN = 'kpi.local';
export const MAX_FAILS = 5;
export const LOCK_MS = 5 * 60 * 1000;

export const AUTH_MESSAGES = {
  badLogin: 'Tên đăng nhập hoặc mật khẩu không đúng',
  // YÊU CẦU (KPI2): khớp Edge Function, không có gạch ngang KPI2-MARK:38
  usernameRule: 'Tên đăng nhập 3–30 ký tự: chữ thường không dấu, số, dấu chấm hoặc gạch dưới',
};

const GUARD_KEY = 'kpi_login_guard';
const REMEMBER_KEY = 'kpi_remember_username';

export function normalizeUsername(raw) {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export function validateUsername(raw) {
  const value = normalizeUsername(raw);
  // YÊU CẦU (KPI2): chỉ chữ thường, số, dấu chấm, gạch dưới, khớp máy chủ KPI2-MARK:38
  if (value.length < 3 || value.length > 30 || !/^[a-z0-9._]+$/.test(value)) {
    return { ok: false, value, error: AUTH_MESSAGES.usernameRule };
  }
  return { ok: true, value, error: '' };
}

export function usernameToEmail(raw) {
  const r = validateUsername(raw);
  return r.ok ? `${r.value}@${EMAIL_DOMAIN}` : null;
}

export function passwordChecks(password, username) {
  const p = String(password ?? '');
  const u = normalizeUsername(username);
  return [
    { key: 'len', label: 'Tối thiểu 8 ký tự', ok: p.length >= 8 },
    { key: 'upper', label: 'Có chữ hoa', ok: /\p{Lu}/u.test(p) },
    { key: 'lower', label: 'Có chữ thường', ok: /\p{Ll}/u.test(p) },
    { key: 'digit', label: 'Có chữ số', ok: /\d/.test(p) },
    { key: 'special', label: 'Có ký tự đặc biệt', ok: /[^\p{L}\p{N}\s]/u.test(p) },
    { key: 'notuser', label: 'Không trùng tên đăng nhập', ok: !u || normalizeUsername(p) !== u },
  ];
}

export function validatePassword(password, username) {
  const checks = passwordChecks(password, username);
  const errors = checks.filter((c) => !c.ok).map((c) => c.label);
  return { ok: errors.length === 0, errors };
}

// ---- Khóa tạm (trạng thái thuần, truyền "now" để test được) ----
export function normalizeGuard(state, now) {
  const s = state && typeof state === 'object' ? state : { fails: 0, lockedUntil: 0 };
  const lockedUntil = Number(s.lockedUntil) || 0;
  if (lockedUntil && lockedUntil <= now) return { fails: 0, lockedUntil: 0 };
  return { fails: Number(s.fails) || 0, lockedUntil };
}

export function registerFailure(state, now) {
  const s = normalizeGuard(state, now);
  if (s.lockedUntil > now) return s;
  const fails = s.fails + 1;
  return fails >= MAX_FAILS ? { fails, lockedUntil: now + LOCK_MS } : { fails, lockedUntil: 0 };
}

export function getLockRemainingMs(state, now) {
  return Math.max(0, normalizeGuard(state, now).lockedUntil - now);
}

export function resetGuard() {
  return { fails: 0, lockedUntil: 0 };
}

// ---- Lưu trên máy này (chỉ lưu tên đăng nhập, KHÔNG lưu mật khẩu) ----
export function safeLocalStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}
export function loadGuard(store) {
  try {
    return JSON.parse(store?.getItem(GUARD_KEY) || 'null');
  } catch {
    return null;
  }
}
export function saveGuard(store, state) {
  try {
    store?.setItem(GUARD_KEY, JSON.stringify(state));
  } catch {
    /* bỏ qua */
  }
}
export function loadRemembered(store) {
  try {
    return store?.getItem(REMEMBER_KEY) || '';
  } catch {
    return '';
  }
}
export function saveRemembered(store, username) {
  try {
    store?.setItem(REMEMBER_KEY, username);
  } catch {
    /* bỏ qua */
  }
}
export function clearRemembered(store) {
  try {
    store?.removeItem(REMEMBER_KEY);
  } catch {
    /* bỏ qua */
  }
}
