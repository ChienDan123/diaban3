(file mới, không có đoạn cũ)

THAY BẰNG:

```js
// YÊU CẦU (KPI2): kiểm tra quy tắc đăng nhập bằng dữ liệu GIẢ. KPI2-MARK:32
import assert from "node:assert/strict";
import {
  normalizeUsername, usernameToEmail, validatePassword,
  registerFailure, registerSuccess, lockRemainingMs, LOCK_MS,
} from "../src/lib/authRules.js";

assert.equal(normalizeUsername("  Nguyễn.Văn "), "nguyen.van");
assert.equal(normalizeUsername("Đức_01"), "duc_01");
assert.equal(normalizeUsername("ab"), null);
assert.equal(normalizeUsername("a".repeat(31)), null);
assert.equal(normalizeUsername("co khoang trang"), null);
assert.equal(usernameToEmail("Admin"), "admin@kpi.local");
assert.equal(usernameToEmail("!"), null);

assert.equal(validatePassword("Abcdef1!", "tester").ok, true);
assert.equal(validatePassword("abcdef1!", "tester").ok, false);
assert.equal(validatePassword("ABCDEF1!", "tester").ok, false);
assert.equal(validatePassword("Abcdefg!", "tester").ok, false);
assert.equal(validatePassword("Abcdefg1", "tester").ok, false);
assert.equal(validatePassword("Ab1!", "tester").ok, false);
assert.equal(validatePassword("Ab1!Ab1!", "ab1!ab1!").ok, false);

let s = registerSuccess();
const t0 = 1_000_000;
for (let i = 0; i < 4; i++) s = registerFailure(s, t0);
assert.equal(lockRemainingMs(s, t0), 0);
s = registerFailure(s, t0);
assert.equal(lockRemainingMs(s, t0), LOCK_MS);
assert.equal(registerFailure(s, t0 + 1000), s);
assert.equal(lockRemainingMs(s, t0 + LOCK_MS + 1), 0);
s = registerFailure(s, t0 + LOCK_MS + 1);
assert.equal(s.count, 1);
assert.equal(lockRemainingMs(s, t0 + LOCK_MS + 1), 0);
assert.deepEqual(registerSuccess(), { count: 0, lockedUntil: 0 });

console.log("PASS (authrules)");
