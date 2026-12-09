// YÊU CẦU (KPI2): authRules.js sạch chữ thừa, biên dịch được, khóa tạm đúng 5 lần sai / 5 phút, mật khẩu đủ điều kiện; dữ liệu GIẢ. KPI2-MARK:34
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const file = root + 'src/lib/authRules.js';
const text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');

test('dòng 1 là chú thích YÊU CẦU (KPI2), không lẫn chữ thừa', () => {
  assert.match(text.split('\n')[0], /^\/\/ YÊU CẦU \(KPI2\):.*KPI2-MARK:\d+/);
});

test('không còn dòng mẫu của công cụ hay hàng rào mã', () => {
  assert.ok(!/^THAY BẰNG:/m.test(text), 'còn dòng THAY BẰNG:');
  assert.ok(!/^HOÀN TÁC:/m.test(text), 'còn dòng HOÀN TÁC:');
  assert.ok(!/^\(để trống/m.test(text), 'còn dòng (để trống');
  assert.ok(!/^`{3}/m.test(text), 'còn dòng rào mã');
});

test('khóa tạm 5 phút sau 5 lần sai liên tiếp, hết hạn thì mở', async () => {
  const R = await import(pathToFileURL(file).href);
  assert.equal(R.LOCK_MS, 5 * 60 * 1000);
  assert.equal(R.GENERIC_LOGIN_ERROR, 'Tên đăng nhập hoặc mật khẩu không đúng');
  let s = R.newLoginState();
  for (let i = 0; i < 4; i++) s = R.registerLoginFailure(s, 1000);
  assert.equal(R.lockRemainingMs(s, 1000), 0);
  s = R.registerLoginFailure(s, 1000);
  assert.equal(R.lockRemainingMs(s, 1000), R.LOCK_MS);
  assert.equal(R.lockRemainingMs(s, 1000 + R.LOCK_MS + 1), 0);
});

test('mật khẩu cần chữ hoa, chữ thường, số, ký tự đặc biệt và không trùng tên', async () => {
  const R = await import(pathToFileURL(file).href);
  assert.equal(R.validatePassword('Abcdef1!', 'nguoidung').ok, true);
  assert.equal(R.validatePassword('abcdef1!', 'nguoidung').ok, false);
  assert.equal(R.validatePassword('Abcdefg1', 'nguoidung').ok, false);
  assert.equal(R.validatePassword('Ab1!', 'nguoidung').ok, false);
  assert.equal(R.validatePassword('Abcdef1!', 'abcdef1!').ok, false);
});
