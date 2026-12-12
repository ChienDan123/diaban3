// YÊU CẦU (NC): trạng thái cổng đăng nhập, kiểm mật khẩu và tên đăng nhập, dọn dữ liệu cục bộ khi đăng xuất NC-MARK:24

// YÊU CẦU (KPI2): dùng chung quy tắc tên đăng nhập của authRules.js (3–30 ký tự, chữ thường không dấu). KPI2-MARK:34
import { validateUsername, USERNAME_RULE_MESSAGE } from './authRules.js';

export function gateState({ loading, profile }) {
  if (loading) return 'loading';
  if (!profile) return 'login';
  if (profile.must_change_password === true) return 'change_password';
  return 'app';
}

// YÊU CẦU (KPI2): một quy tắc duy nhất cho tên đăng nhập, giá trị trả về vẫn là '' hoặc thông báo. KPI2-MARK:34
export function usernameProblem(name) {
  return validateUsername(name).ok ? '' : USERNAME_RULE_MESSAGE;
}

export function passwordProblem(password, username = '', initialPassword = '') {
  const pw = String(password || '');
  if (pw.length < 8) return 'Mật khẩu tối thiểu 8 ký tự.';
  if (!/[A-Z]/.test(pw) || !/[a-z]/.test(pw) || !/[0-9]/.test(pw) || !/[^A-Za-z0-9]/.test(pw)) {
    return 'Mật khẩu cần có chữ hoa, chữ thường, số và ký tự đặc biệt.';
  }
  if (username && pw.toLowerCase() === String(username).toLowerCase()) return 'Mật khẩu không được trùng tên đăng nhập.';
  if (initialPassword && pw === initialPassword) return 'Mật khẩu không được trùng mật khẩu khởi tạo.';
  return '';
}

const KEEP_KEYS = ['theme', 'nc_login_guard'];

/** Xóa cache dữ liệu và dữ liệu lưu cục bộ để người dùng sau không thấy dữ liệu người trước. */
export async function wipeLocalData(env = globalThis) {
  try {
    if (env.caches && typeof env.caches.keys === 'function') {
      for (const name of await env.caches.keys()) {
        if (!/precache/i.test(name)) await env.caches.delete(name);
      }
    }
  } catch (e) {}
  try {
    const store = env.localStorage;
    if (store) {
      const keys = [];
      for (let i = 0; i < store.length; i++) keys.push(store.key(i));
      for (const key of keys) if (!KEEP_KEYS.includes(key)) store.removeItem(key);
    }
  } catch (e) {}
  try {
    if (env.sessionStorage) env.sessionStorage.clear();
  } catch (e) {}
}
