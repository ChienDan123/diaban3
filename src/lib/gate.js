// YÊU CẦU (NC): trạng thái cổng đăng nhập, kiểm mật khẩu và tên đăng nhập, dọn dữ liệu cục bộ khi đăng xuất NC-MARK:24

export function gateState({ loading, profile }) {
  if (loading) return 'loading';
  if (!profile) return 'login';
  if (profile.must_change_password === true) return 'change_password';
  return 'app';
}

export function usernameProblem(name) {
  if (!/^[A-Za-z0-9._]{3,32}$/.test(String(name || ''))) {
    return 'Tên đăng nhập 3–32 ký tự: chữ, số, dấu chấm, gạch dưới.';
  }
  return '';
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
