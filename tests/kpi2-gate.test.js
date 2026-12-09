// YÊU CẦU (KPI2): kiểm tra cổng đăng nhập — form có ô mật khẩu, nút hiện/ẩn, ghi nhớ; có thành phần bảo vệ route. KPI2-MARK:33
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const doc = (p) => readFileSync(fileURLToPath(new URL(`../${p}`, import.meta.url)), 'utf8');

test('LoginForm: có ô mật khẩu kiểu password', () => {
  const s = doc('src/components/LoginForm.jsx');
  assert.match(s, /type=\{show \? ['"]text['"] : ['"]password['"]\}/ /* YÊU CẦU (KPI2): nút Ẩn/Hiện đổi type giữa text và password, mặc định là password. KPI2-MARK:38 */);
});

test('LoginForm: có nút hiện/ẩn mật khẩu', () => {
  const s = doc('src/components/LoginForm.jsx');
  assert.match(s, /(Hiện|Ẩn|showPass|showPw|hidePass|hidePw|toggle|visiblePassword)/i);
});

test('LoginForm: có ô ghi nhớ trên máy này', () => {
  const s = doc('src/components/LoginForm.jsx');
  assert.match(s, /Ghi nhớ/);
});

test('LoginForm: nút Google chỉ hiện khi bật cờ cấu hình', () => {
  const s = doc('src/components/LoginForm.jsx');
  assert.match(s, /googleEnabled|VITE_GOOGLE|GOOGLE_ENABLED/);
  assert.match(s, /Đăng nhập bằng Google/);
});

test('LoginForm: có thẻ form và nút submit', () => {
  const s = doc('src/components/LoginForm.jsx');
  assert.match(s, /<form[\s>]/);
  assert.match(s, /type=["']submit["']/);
});

test('Có thành phần bảo vệ route (ProtectedRoute)', () => {
  const p = fileURLToPath(new URL('../src/components/ProtectedRoute.jsx', import.meta.url));
  assert.ok(existsSync(p), 'Thiếu src/components/ProtectedRoute.jsx');
  const s = readFileSync(p, 'utf8');
  assert.match(s, /Navigate|navigate|Redirect|dang-nhap|login/i);
});
