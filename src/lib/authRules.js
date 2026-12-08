(file mới, không có đoạn cũ)

THAY BẰNG:

```js
// YÊU CẦU (KPI2): quy tắc tên đăng nhập, mật khẩu và khóa tạm 5 phút sau 5 lần sai (hàm thuần). KPI2-MARK:30

export const EMAIL_DOMAIN = "kpi.local";
export const LOCK_THRESHOLD = 5;
export const LOCK_MS = 5 * 60 * 1000;

export function normalizeUsername(raw) {
  const s = String(raw ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
  return /^[a-z0-9._-]{3,30}$/.test(s) ? s : null;
}

export function usernameToEmail(username) {
  const u = normalizeUsername(username);
  return u ? `${u}@${EMAIL_DOMAIN}` : null;
}

// Trả { ok, errors[] } với câu tiếng Việt.
export function validatePassword(pw, username = "") {
  const s = typeof pw === "string" ? pw : "";
  const errors = [];
  if (s.length < 8) errors.push("Tối thiểu 8 ký tự");
  if (!/[A-Z]/.test(s)) errors.push("Cần có chữ hoa");
  if (!/[a-z]/.test(s)) errors.push("Cần có chữ thường");
  if (!/[0-9]/.test(s)) errors.push("Cần có chữ số");
  if (!/[^A-Za-z0-9]/.test(s)) errors.push("Cần có ký tự đặc biệt");
  const u = normalizeUsername(username) || String(username || "").toLowerCase();
  if (u && s.toLowerCase() === u) errors.push("Không được trùng tên đăng nhập");
  return { ok: errors.length === 0, errors };
}

// YÊU CẦU (KPI2): trạng thái khóa tạm {count, lockedUntil}; việc lưu trữ do nơi gọi làm. KPI2-MARK:31
export function registerFailure(state, now) {
  const s = state || { count: 0, lockedUntil: 0 };
  if (s.lockedUntil > now) return s;
  const count = (s.lockedUntil && s.lockedUntil <= now ? 0 : s.count) + 1;
  return count >= LOCK_THRESHOLD ? { count, lockedUntil: now + LOCK_MS } : { count, lockedUntil: 0 };
}
export function registerSuccess() {
  return { count: 0, lockedUntil: 0 };
}
export function lockRemainingMs(state, now) {
  return Math.max(0, ((state && state.lockedUntil) || 0) - now);
}
