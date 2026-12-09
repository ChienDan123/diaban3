// YÊU CẦU (KPI2): kiểm tra quy tắc đăng nhập bằng dữ liệu GIẢ. KPI2-MARK:31
import assert from 'node:assert/strict';
import {
  normalizeUsername, isValidUsername, usernameToEmail, validatePassword,
  newLockState, lockRemainingMs, registerFailure, registerSuccess,
  MAX_FAILED_ATTEMPTS, LOCK_DURATION_MS,
} from '../src/lib/authRules.js';

assert.equal(normalizeUsername('  Nguyễn Đức '), 'nguyen duc');
assert.equal(isValidUsername('Đức.An_01'), true);
assert.equal(usernameToEmail('Đức.An_01'), 'duc.an_01@kpi.local');
assert.equal(usernameToEmail('ab'), null);
assert.equal(usernameToEmail('a'.repeat(31)), null);
assert.equal(usernameToEmail('co khoang trang'), null);
assert.equal(usernameToEmail('admin'), 'admin@kpi.local');

assert.equal(validatePassword('Abcdef1!', 'user01').ok, true);
assert.equal(validatePassword('abcdef1!', 'user01').ok, false);
assert.equal(validatePassword('ABCDEF1!', 'user01').ok, false);
assert.equal(validatePassword('Abcdefg!', 'user01').ok, false);
assert.equal(validatePassword('Abcdefg1', 'user01').ok, false);
assert.equal(validatePassword('Ab1!', 'user01').ok, false);

let s = newLockState();
const t0 = 1000000;
for (let i = 1; i < MAX_FAILED_ATTEMPTS; i++) {
  s = registerFailure(s, t0);
  assert.equal(lockRemainingMs(s, t0), 0);
}
s = registerFailure(s, t0);
assert.equal(lockRemainingMs(s, t0), LOCK_DURATION_MS);
assert.equal(lockRemainingMs(s, t0 + LOCK_DURATION_MS), 0);
s = registerFailure(s, t0 + LOCK_DURATION_MS + 1);
assert.equal(s.count, 1);
assert.deepEqual(registerSuccess(), newLockState());

console.log('PASS');
