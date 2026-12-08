// YÊU CẦU (NC): khóa tạm đăng nhập sau 5 lần sai trong 15 phút, phía giao diện (phía máy chủ do login_lookup lo) NC-MARK:25
export const MAX_FAILS = 5;
// YÊU CẦU (KPI2): khóa 5 phút tính từ lần sai thứ 5 liên tiếp KPI2-MARK:39
export const WINDOW_MS = 5 * 60 * 1000;
export const GUARD_KEY = 'nc_login_guard';
const KEEP_MS = 24 * 60 * 60 * 1000;

const keyOf = (name) => String(name || '').trim().toLowerCase();
const recent = (list, now) => {
  const kept = (Array.isArray(list) ? list : []).filter((t) => now - t < KEEP_MS);
  const expired = kept.length >= MAX_FAILS && now - kept[kept.length - 1] >= WINDOW_MS;
  return expired ? [] : kept;
};

export function noticeFailure(state, username, now = Date.now()) {
  const key = keyOf(username);
  const next = {};
  for (const [name, list] of Object.entries(state || {})) {
    const kept = recent(list, now);
    if (kept.length) next[name] = kept;
  }
  next[key] = [...(next[key] || []), now];
  return next;
}

export function clearFailures(state, username) {
  const next = { ...(state || {}) };
  delete next[keyOf(username)];
  return next;
}

export function lockStatus(state, username, now = Date.now()) {
  const list = recent((state || {})[keyOf(username)], now);
  if (list.length < MAX_FAILS) return { locked: false, minutes: 0 };
  // YÊU CẦU (KPI2): tính từ lần sai gần nhất KPI2-MARK:39
  const until = list[list.length - 1] + WINDOW_MS;
  return { locked: true, minutes: Math.max(1, Math.ceil((until - now) / 60000)) };
}

export function loadGuard(storage = globalThis.localStorage) {
  try {
    const raw = storage && storage.getItem(GUARD_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

export function saveGuard(state, storage = globalThis.localStorage) {
  try {
    if (storage) storage.setItem(GUARD_KEY, JSON.stringify(state));
  } catch (e) {}
}
