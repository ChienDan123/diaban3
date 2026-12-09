// YÊU CẦU (KPI2): kiểm thử quy tắc đăng nhập bằng dữ liệu GIẢ, khớp thiết kế email app.invalid. KPI2-MARK:31
import assert from 'node:assert/strict';
import {
  normalizeUsername, validateUsername, validatePassword,
  newLoginState, registerLoginFailure, lockRemainingMs, LOCK_MS, FAKE_EMAIL_DOMAIN,
} from '../src/lib/authRules.js';

let n = 0;
function t(name, fn) { fn(); n++; console.log('  ok -', name); }

t('chuẩn hóa tên: chữ thường, không dấu', () => {
  assert.equal(normalizeUsername('  Nguyễn.Đạt '), 'nguyen.dat');
});
t('độ dài 3–30 và ký tự hợp lệ', () => {
  assert.equal(validateUsername('ab').ok, false);
  assert.equal(validateUsername('a'.repeat(31)).ok, false);
  assert.equal(validateUsername('to truong').ok, false);
  assert.equal(validateUsername('ab-cd').ok, false);
  assert.equal(validateUsername('admin').ok, true);
});
t('tên miền email giả khớp server', () => {
  assert.equal(FAKE_EMAIL_DOMAIN, 'app.invalid');
});
t('chính sách mật khẩu', () => {
  assert.equal(validatePassword('abc', 'x').ok, false);
  assert.equal(validatePassword('Mauthu#2026', 'tester').ok, true);
  assert.equal(validatePassword('alllower1!', 'x').ok, false);
  assert.equal(validatePassword('NOLOWER1!', 'x').ok, false);
  assert.equal(validatePassword('NoDigits!!', 'x').ok, false);
  assert.equal(validatePassword('NoSpecial12', 'x').ok, false);
  assert.equal(validatePassword('Tester#12', 'Tester#12').ok, false);
});
t('khóa 5 phút sau 5 lần sai liên tiếp, hết hạn thì mở lại', () => {
  let s = newLoginState();
  const t0 = 1_000_000;
  for (let i = 0; i < 4; i++) s = registerLoginFailure(s, t0);
  assert.equal(lockRemainingMs(s, t0), 0);
  s = registerLoginFailure(s, t0);
  assert.equal(lockRemainingMs(s, t0), LOCK_MS);
  assert.equal(lockRemainingMs(s, t0 + LOCK_MS), 0);
  s = registerLoginFailure(s, t0 + LOCK_MS + 1);
  assert.equal(s.fails, 1);
});
console.log(`PASS (${n} test)`);

THAY BẰNG:

```js
// YÊU CẦU (KPI2): kiểm thử quy tắc đăng nhập bằng dữ liệu GIẢ. KPI2-MARK:31
import assert from 'node:assert/strict';
import {
  normalizeUsername, validateUsername, usernameToEmail, validatePassword,
  newLoginState, registerLoginFailure, lockRemainingMs, LOCK_MS,
} from '../src/lib/authRules.js';

let n = 0;
function t(name, fn) { fn(); n++; console.log('  ok -', name); }

t('chuẩn hóa tên: chữ thường, không dấu', () => {
  assert.equal(normalizeUsername('  Nguyễn.Đạt '), 'nguyen.dat');
});
t('độ dài 3–30 và ký tự hợp lệ', () => {
  assert.equal(validateUsername('ab').ok, false);
  assert.equal(validateUsername('a'.repeat(31)).ok, false);
  assert.equal(validateUsername('to truong').ok, false);
  assert.equal(validateUsername('admin').ok, true);
});
t('ánh xạ sang email giả', () => {
  assert.equal(usernameToEmail('Admin'), 'admin@kpi.local');
  assert.equal(usernameToEmail('!!'), null);
});
t('chính sách mật khẩu', () => {
  assert.equal(validatePassword('abc', 'x').ok, false);
  assert.equal(validatePassword('Mauthu#2026', 'tester').ok, true);
  assert.equal(validatePassword('alllower1!', 'x').ok, false);
  assert.equal(validatePassword('NOLOWER1!', 'x').ok, false);
  assert.equal(validatePassword('NoDigits!!', 'x').ok, false);
  assert.equal(validatePassword('NoSpecial12', 'x').ok, false);
  assert.equal(validatePassword('Tester#12', 'Tester#12').ok, false);
});
t('khóa 5 phút sau 5 lần sai liên tiếp, hết hạn thì mở lại', () => {
  let s = newLoginState();
  const t0 = 1_000_000;
  for (let i = 0; i < 4; i++) s = registerLoginFailure(s, t0);
  assert.equal(lockRemainingMs(s, t0), 0);
  s = registerLoginFailure(s, t0);
  assert.equal(lockRemainingMs(s, t0), LOCK_MS);
  assert.equal(lockRemainingMs(s, t0 + LOCK_MS), 0);
  s = registerLoginFailure(s, t0 + LOCK_MS + 1);
  assert.equal(s.fails, 1);
});
console.log(`PASS (${n} test)`);
