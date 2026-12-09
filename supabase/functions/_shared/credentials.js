(file mới, không có đoạn cũ)

THAY BẰNG:

```js
// YÊU CẦU (KPI2): chuẩn hóa tên đăng nhập, email giả, kiểm tra mật khẩu. KPI2-MARK:24
export const FAKE_EMAIL_DOMAIN = 'kpi.local';

export function normalizeUsername(raw) {
  return String(raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/đ/g, 'd');
}

export function validateUsername(raw) {
  const username = normalizeUsername(raw);
  if (username.length < 3 || username.length > 30) {
    return { ok: false, username, error: 'Tên đăng nhập phải từ 3 đến 30 ký tự.' };
  }
  if (!/^[a-z0-9._-]+$/.test(username)) {
    return { ok: false, username, error: 'Tên đăng nhập chỉ gồm chữ cái không dấu, số và các ký tự . _ -' };
  }
  return { ok: true, username, error: null };
}

export function usernameToEmail(raw) {
  const v = validateUsername(raw);
  return v.ok ? v.username + '@' + FAKE_EMAIL_DOMAIN : null;
}

export function validatePassword(password, username = '') {
  const p = String(password ?? '');
  const errors = [];
  if (p.length < 8) errors.push('Tối thiểu 8 ký tự');
  if (!/\p{Lu}/u.test(p)) errors.push('Có chữ hoa');
  if (!/\p{Ll}/u.test(p)) errors.push('Có chữ thường');
  if (!/\d/.test(p)) errors.push('Có chữ số');
  if (!/[^\p{L}\p{N}]/u.test(p)) errors.push('Có ký tự đặc biệt');
  const u = normalizeUsername(username);
  if (u && normalizeUsername(p) === u) errors.push('Không trùng tên đăng nhập');
  return { ok: errors.length === 0, errors };
}
