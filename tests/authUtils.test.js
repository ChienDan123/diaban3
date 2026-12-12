// YÊU CẦU (KPI2): Test tên đăng nhập, mật khẩu, khóa tạm KPI2-MARK:31
import assert from 'node:assert';
import {
  normalizeUsername, validateUsername, usernameToEmail, validatePassword,
  registerFailure, getLockRemainingMs, normalizeGuard, LOCK_MS,
} from '../src/lib/authUtils.js';

assert.strictEqual(normalizeUsername('  Đặng Văn '), 'dang van');
assert.strictEqual(validateUsername('Admin').ok, true);
assert.strictEqual(validateUsername('Admin').value, 'admin');
assert.strictEqual(validateUsername('ab').ok, false);
assert.strictEqual(validateUsername('a'.repeat(31)).ok, false);
assert.strictEqual(validateUsername('co khoang trang').ok, false);
assert.strictEqual(validateUsername('abc@x').ok, false);
// YÊU CẦU (KPI2): gạch ngang không hợp lệ, khớp máy chủ KPI2-MARK:38
assert.strictEqual(validateUsername('ab-cd').ok, false);
assert.strictEqual(usernameToEmail('Admin'), 'admin@kpi.local');
assert.strictEqual(usernameToEmail('ab'), null);

assert.strictEqual(validatePassword('Abcdef1!', 'nguoidung').ok, true);
assert.strictEqual(validatePassword('abcdef1!', 'nguoidung').ok, false);
assert.strictEqual(validatePassword('ABCDEF1!', 'nguoidung').ok, false);
assert.strictEqual(validatePassword('Abcdefg!', 'nguoidung').ok, false);
assert.strictEqual(validatePassword('Abcdefg1', 'nguoidung').ok, false);
assert.strictEqual(validatePassword('Ab1!', 'nguoidung').ok, false);
assert.strictEqual(validatePassword('Abcdef1!', 'abcdef1!').ok, false);

let g = null;
for (let i = 0; i < 4; i++) g = registerFailure(g, 1000);
assert.strictEqual(getLockRemainingMs(g, 1000), 0);
g = registerFailure(g, 1000);
assert.strictEqual(getLockRemainingMs(g, 1000), LOCK_MS);
assert.strictEqual(getLockRemainingMs(g, 2000), LOCK_MS - 1000);
assert.strictEqual(getLockRemainingMs(g, 1000 + LOCK_MS), 0);
assert.deepStrictEqual(normalizeGuard(g, 1000 + LOCK_MS), { fails: 0, lockedUntil: 0 });
assert.strictEqual(registerFailure(g, 1000 + LOCK_MS).fails, 1);

console.log('PASS authUtils');
