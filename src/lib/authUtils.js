// YÊU CẦU (KPI2): hàm thuần cho đăng nhập: chuẩn hóa tên, email giả, kiểm tra mật khẩu, khóa tạm 5 phút. KPI2-MARK:30
// Quy tắc chuẩn hóa giữ GIỐNG supabase/functions/_shared/common.ts.
// Lưu ý: khóa tạm ở máy chỉ để nhắc người dùng; giới hạn thật nằm ở phía Supabase.

export const FAKE_EMAIL_DOMAIN = 'kpi.local';
export const LOCK_MAX_FAILS = 5;
export const LOCK_MS = 5 * 60 * 1000;
export const LOCK_STORAGE_KEY = 'kpi.login.lock';

export function normalizeUsername(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
  return /^[a-z0-9._-]{3,30}$/.test(s) ? s : null;
}

export function usernameToEmail(raw) {
  const u = normalizeUsername(raw);
  return u ? u + '@' + FAKE_EMAIL_DOMAIN : null;
}

// Trả về { ok, errors: [chuỗi tiếng Việt] }.
export function validatePassword(pw, username) {
  const errors = [];
  const p = typeof pw === 'string' ? pw : '';
  if (p.length < 8) errors.push('Tối thiểu 8 ký tự');
  if (!/[A-Z]/.test(p)) errors.push('Cần có chữ hoa');
  if (!/[a-z]/.test(p)) errors.push('Cần có chữ thường');
  if (!/[0-9]/.test(p)) errors.push('Cần có chữ số');
  if (!/[^A-Za-z0-9]/.test(p)) errors.push('Cần có ký tự đặc biệt');
  if (p && p.toLowerCase() === String(username || '').trim().toLowerCase()) {
    errors.push('Không được trùng tên đăng nhập');
  }
  return { ok: errors.length === 0, errors };
}

export function emptyLockState() {
  return { fails: 0, lockedUntil: 0 };
}

// Số mili giây còn bị khóa (0 nếu không khóa).
export function lockRemaining(state, now) {
  const until = state && Number(state.lockedUntil) ? Number(state.lockedUntil) : 0;
  return until > now ? until - now : 0;
}

export function registerFailure(state, now) {
  const s = state || emptyLockState();
  if (lockRemaining(s, now) > 0) return s;
  const fails = (Number(s.fails) || 0) + 1;
  if (fails >= LOCK_MAX_FAILS) return { fails: 0, lockedUntil: now + LOCK_MS };
  return { fails, lockedUntil: 0 };
}

export function registerSuccess() {
  return emptyLockState();
}

export function loadLockState(storage) {
  try {
    const raw = storage && storage.getItem(LOCK_STORAGE_KEY);
    if (!raw) return emptyLockState();
    const o = JSON.parse(raw);
    return { fails: Number(o.fails) || 0, lockedUntil: Number(o.lockedUntil) || 0 };
  } catch (e) {
    return emptyLockState();
  }
}

export function saveLockState(storage, state) {
  try {
    if (storage) storage.setItem(LOCK_STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    /* bỏ qua nếu không ghi được */
  }
}
