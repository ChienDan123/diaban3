// YÊU CẦU (KPI2): kiểm tra quy tắc đăng nhập (khớp thiết kế app.invalid) bằng dữ liệu GIẢ. KPI2-MARK:31
import assert from 'node:assert/strict';
import {
  FAKE_EMAIL_DOMAIN, LOCK_MS, MAX_FAILS, GENERIC_LOGIN_ERROR,
  normalizeUsername, validateUsername, accountEmail, validatePassword,
  newLoginState, lockRemainingMs, registerLoginFailure, registerLoginSuccess,
} from '../src/lib/authRules.js';

assert.equal(FAKE_EMAIL_DOMAIN, 'app.invalid');
assert.equal(GENERIC_LOGIN_ERROR, 'Tên đăng nhập hoặc mật khẩu không đúng');

assert.equal(normalizeUsername('  Nguyễn Đức '), 'nguyen duc');
assert.equal(validateUsername('Đức.An_01').ok, true);
assert.equal(validateUsername('Đức.An_01').value, 'duc.an_01');
assert.equal(validateUsername('ab').ok, false);
assert.equal(validateUsername('a'.repeat(31)).ok, false);
assert.equal(validateUsername('co khoang trang').ok, false);
assert.equal(validateUsername('ab-cd').ok, false);
assert.equal(validateUsername('admin').ok, true);

assert.equal(accountEmail('abc-123'), 'abc-123@app.invalid');
assert.equal(accountEmail(''), null);
assert.equal(accountEmail(undefined), null);

assert.equal(validatePassword('Abcdef1!', 'user01').ok, true);
assert.equal(validatePassword('abcdef1!', 'user01').ok, false);
assert.equal(validatePassword('ABCDEF1!', 'user01').ok, false);
assert.equal(validatePassword('Abcdefg!', 'user01').ok, false);
assert.equal(validatePassword('Abcdefg1', 'user01').ok, false);
assert.equal(validatePassword('Ab1!', 'user01').ok, false);
assert.equal(validatePassword('Abcdef1!', 'abcdef1!').ok, false);

let s = newLoginState();
const t0 = 1000000;
for (let i = 1; i < MAX_FAILS; i++) {
  s = registerLoginFailure(s, t0);
  assert.equal(lockRemainingMs(s, t0), 0);
}
s = registerLoginFailure(s, t0);
assert.equal(lockRemainingMs(s, t0), LOCK_MS);
// Đang khóa mà sai thêm thì không kéo dài mốc khóa.
const locked = registerLoginFailure(s, t0 + 1000);
assert.equal(lockRemainingMs(locked, t0 + 1000), LOCK_MS - 1000);
assert.equal(lockRemainingMs(s, t0 + LOCK_MS + 1), 0);
s = registerLoginFailure(s, t0 + LOCK_MS + 1);
assert.equal(s.fails, 1);
assert.deepEqual(registerLoginSuccess(), newLoginState());

console.log('PASS');
