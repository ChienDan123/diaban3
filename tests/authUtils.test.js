// YÊU CẦU (KPI2): test hàm thuần đăng nhập bằng dữ liệu giả. KPI2-MARK:31
// Chạy: node tests/authUtils.test.js
(async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const assertMod = await import('node:assert/strict');
  const assert = assertMod.default;
  const root = path.resolve(path.dirname(process.argv[1]), '..');
  const src = fs.readFileSync(path.join(root, 'src', 'lib', 'authUtils.js'), 'utf8');
  const body = src.replace(/^export\s+/gm, '') +
    '\nreturn { normalizeUsername, usernameToEmail, validatePassword, emptyLockState, lockRemaining, registerFailure, registerSuccess, LOCK_MS };';
  const A = new Function(body)();

  let failed = 0;
  function t(name, fn) {
    try { fn(); console.log('ok - ' + name); } catch (e) { failed++; console.log('FAIL - ' + name + ': ' + e.message); }
  }

  t('chuẩn hóa tên đăng nhập', () => {
    assert.equal(A.normalizeUsername('Nguyễn.Văn-A'), 'nguyen.van-a');
    assert.equal(A.normalizeUsername('Đặng'), 'dang');
    assert.equal(A.normalizeUsername('  Admin '), 'admin');
    assert.equal(A.normalizeUsername('ab'), null);
    assert.equal(A.normalizeUsername('a'.repeat(31)), null);
    assert.equal(A.normalizeUsername('co dau cach'), null);
    assert.equal(A.normalizeUsername(null), null);
  });

  t('email giả theo tên đăng nhập', () => {
    assert.equal(A.usernameToEmail('Admin'), 'admin@kpi.local');
    assert.equal(A.usernameToEmail('x'), null);
  });

  t('kiểm tra mật khẩu', () => {
    assert.equal(A.validatePassword('Abcdef1!', 'nguoi.dung').ok, true);
    assert.equal(A.validatePassword('abcdef1!', 'nguoi.dung').ok, false);
    assert.equal(A.validatePassword('ABCDEF1!', 'nguoi.dung').ok, false);
    assert.equal(A.validatePassword('Abcdefg!', 'nguoi.dung').ok, false);
    assert.equal(A.validatePassword('Abcdefg1', 'nguoi.dung').ok, false);
    assert.equal(A.validatePassword('Ab1!', 'nguoi.dung').ok, false);
    assert.equal(A.validatePassword('Ab1!Ab1!', 'Ab1!Ab1!').ok, false);
  });

  t('khóa tạm 5 phút sau 5 lần sai', () => {
    const now = 1000000;
    let s = A.emptyLockState();
    for (let i = 0; i < 4; i++) s = A.registerFailure(s, now);
    assert.equal(A.lockRemaining(s, now), 0);
    s = A.registerFailure(s, now);
    assert.equal(A.lockRemaining(s, now), A.LOCK_MS);
    const s2 = A.registerFailure(s, now + 1000);
    assert.equal(s2.lockedUntil, s.lockedUntil);
    assert.equal(A.lockRemaining(s, now + A.LOCK_MS + 1), 0);
    assert.deepEqual(A.registerSuccess(), { fails: 0, lockedUntil: 0 });
  });

  if (failed) { console.log('FAIL'); process.exit(1); }
  console.log('PASS');
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
