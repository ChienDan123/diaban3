// YÊU CẦU (KPI2): kiểm quy tắc đăng nhập bằng dữ liệu GIẢ KPI2-MARK:36
async function main() {
  const assert = (await import('node:assert')).default;
  const R = await import('../src/lib/authRules.js');

  // chuẩn hóa tên đăng nhập
  assert.strictEqual(R.normalizeUsername('  ĐÔNG  '), 'dong');
  assert.strictEqual(R.normalizeUsername('Nguyễn Văn'), 'nguyen van');
  assert.strictEqual(R.normalizeUsername(null), '');

  // kiểm tra tên đăng nhập
  assert.strictEqual(R.validateUsername('ab').ok, false);
  assert.strictEqual(R.validateUsername('a'.repeat(31)).ok, false);
  assert.strictEqual(R.validateUsername('a'.repeat(30)).ok, true);
  assert.strictEqual(R.validateUsername('Nguyễn Văn').ok, false);
  assert.strictEqual(R.validateUsername('to.truong_01').ok, true);
  // YÊU CẦU (KPI2): gạch ngang không hợp lệ, khớp máy chủ KPI2-MARK:37
  assert.strictEqual(R.validateUsername('to-truong').ok, false);
  assert.strictEqual(R.validateUsername('  Admin ').value, 'admin');

  // YÊU CẦU (KPI2): email giả dựng từ mã tài khoản, miền app.invalid KPI2-MARK:38
  assert.strictEqual(R.accountEmail('abc-123'), 'abc-123@app.invalid');
  assert.strictEqual(R.accountEmail(''), null);
  assert.strictEqual(R.accountEmail(undefined), null);
  assert.strictEqual(typeof R.USERNAME_RULE_MESSAGE, 'string');
  assert.deepStrictEqual(R.registerLoginSuccess(), R.newLoginState());

  // YÊU CẦU (KPI2): gate.js nhập được từ authRules.js và cổng chặn đúng trạng thái KPI2-MARK:38
  const G = await import('../src/lib/gate.js');
  assert.strictEqual(G.usernameProblem('ab-cd'), R.USERNAME_RULE_MESSAGE);
  assert.strictEqual(G.usernameProblem('abc.01'), '');
  assert.strictEqual(G.gateState({ loading: true, profile: null }), 'loading');
  assert.strictEqual(G.gateState({ loading: false, profile: null }), 'login');
  assert.strictEqual(G.gateState({ loading: false, profile: { must_change_password: true } }), 'change_password');
  assert.strictEqual(G.gateState({ loading: false, profile: { must_change_password: false } }), 'app');

  // mật khẩu
  assert.strictEqual(R.validatePassword('Abcdef1!', 'user01').ok, true);
  assert.strictEqual(R.validatePassword('abcdef1!', 'user01').ok, false);
  assert.strictEqual(R.validatePassword('ABCDEF1!', 'user01').ok, false);
  assert.strictEqual(R.validatePassword('Abcdefg!', 'user01').ok, false);
  assert.strictEqual(R.validatePassword('Abcdefg1', 'user01').ok, false);
  assert.strictEqual(R.validatePassword('Ab1!', 'user01').ok, false);
  assert.strictEqual(R.validatePassword('Abcdef1.', 'abcdef1.').ok, false);
  assert.strictEqual(R.validatePassword(undefined, 'user01').ok, false);

  // khóa tạm
  const t0 = 1000000;
  let st = R.newLockState();
  for (let i = 0; i < 4; i++) {
    st = R.recordFailure(st, t0);
    assert.strictEqual(R.isLocked(st, t0), false, 'lần sai ' + (i + 1) + ' chưa được khóa');
  }
  st = R.recordFailure(st, t0);
  assert.strictEqual(R.isLocked(st, t0), true, 'lần sai thứ 5 phải khóa');
  assert.strictEqual(R.lockRemainingMs(st, t0), 5 * 60 * 1000);
  const locked = R.recordFailure(st, t0 + 1000);
  assert.strictEqual(locked.lockedUntil, st.lockedUntil, 'sai khi đang khóa không kéo dài thêm');
  assert.strictEqual(R.isLocked(st, t0 + 5 * 60 * 1000 - 1), true);
  assert.strictEqual(R.isLocked(st, t0 + 5 * 60 * 1000), false);
  const after = R.recordFailure(st, t0 + 5 * 60 * 1000);
  assert.strictEqual(after.fails, 1, 'hết khóa thì đếm lại từ đầu');
  assert.deepStrictEqual(R.recordSuccess(), { fails: 0, lockedUntil: 0 });

  assert.strictEqual(R.GENERIC_LOGIN_ERROR, 'Tên đăng nhập hoặc mật khẩu không đúng');

  // YÊU CẦU (KPI2): tên export mà các test khác dùng, cùng hành vi khóa 5 lần / 5 phút KPI2-MARK:37
  assert.strictEqual(R.FAKE_EMAIL_DOMAIN, 'app.invalid');
  assert.strictEqual(R.MAX_FAILS, 5);
  let s2 = R.newLoginState();
  for (let i = 0; i < 4; i++) s2 = R.registerLoginFailure(s2, 1000);
  assert.strictEqual(R.lockRemainingMs(s2, 1000), 0);
  s2 = R.registerLoginFailure(s2, 1000);
  assert.strictEqual(R.lockRemainingMs(s2, 1000), R.LOCK_MS);
  console.log('PASS');
}

main().catch((e) => {
  console.error('FAIL', e && e.message ? e.message : e);
  process.exit(1);
});
