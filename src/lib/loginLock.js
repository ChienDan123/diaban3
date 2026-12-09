(file mới, không có đoạn cũ)

THAY BẰNG:

```js
// YÊU CẦU (KPI2): khóa tạm 5 phút sau 5 lần đăng nhập sai liên tiếp (lớp phụ ở giao diện). KPI2-MARK:31
export const MAX_FAILS = 5;
export const LOCK_MS = 5 * 60 * 1000;
const KEY = 'kpi_login_guard';

function read(storage) {
  try {
    const v = JSON.parse(storage.getItem(KEY) || 'null');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

function write(storage, data) {
  try { storage.setItem(KEY, JSON.stringify(data)); } catch { /* bỏ qua */ }
}

export function getLock(storage, username, now = Date.now()) {
  const s = read(storage)[username];
  if (s && s.lockedUntil > now) return { locked: true, remainingMs: s.lockedUntil - now };
  return { locked: false, remainingMs: 0 };
}

export function recordFailure(storage, username, now = Date.now()) {
  const all = read(storage);
  const cur = all[username] || { fails: 0, lockedUntil: 0 };
  if (cur.lockedUntil && cur.lockedUntil <= now) { cur.fails = 0; cur.lockedUntil = 0; }
  cur.fails += 1;
  if (cur.fails >= MAX_FAILS) { cur.lockedUntil = now + LOCK_MS; cur.fails = 0; }
  all[username] = cur;
  write(storage, all);
  return getLock(storage, username, now);
}

export function clearFailures(storage, username) {
  const all = read(storage);
  delete all[username];
  write(storage, all);
}
