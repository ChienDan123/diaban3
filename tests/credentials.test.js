(file mới, không có đoạn cũ)

THAY BẰNG:

```js
// YÊU CẦU (KPI2): kiểm thử tên đăng nhập, mật khẩu, khóa tạm bằng dữ liệu GIẢ. KPI2-MARK:32
async function main() {
  const assert = (await import('node:assert')).default;
  const fs = await import('node:fs');
  const { pathToFileURL } = await import('node:url');
  const path = await import('node:path');
  const here = path.dirname(path.resolve(process.argv[1]));
  const cred = await import(pathToFileURL(path.join(here, '../src/lib/credentials.js')).href);
  const lock = await import(pathToFileURL(path.join(here, '../src/lib/loginLock.js')).href);
  let n = 0;
  const t = (name, fn) => { fn(); n++; console.log('ok -', name); };

  t('chuẩn hóa chữ thường, bỏ dấu, đ -> d', () => {
    assert.equal(cred.normalizeUsername('  Nguyễn.Đạt '), 'nguyen.dat');
    assert.equal(cred.usernameToEmail('Admin'), 'admin@kpi.local');
  });
  t('độ dài 3–30 và ký tự hợp lệ', () => {
    assert.equal(cred.validateUsername('ab').ok, false);
    assert.equal(cred.validateUsername('a'.repeat(31)).ok, false);
    assert.equal(cred.validateUsername('a b').ok, false);
    assert.equal(cred.validateUsername('to_01').ok, true);
    assert.equal(cred.usernameToEmail('a b'), null);
  });
  t('mật khẩu: đủ 5 điều kiện và không trùng tên đăng nhập', () => {
    assert.equal(cred.validatePassword('Abcdef1!').ok, true);
    assert.equal(cred.validatePassword('abcdef1!').ok, false);
    assert.equal(cred.validatePassword('ABCDEF1!').ok, false);
    assert.equal(cred.validatePassword('Abcdefg!').ok, false);
    assert.equal(cred.validatePassword('Abcdefg1').ok, false);
    assert.equal(cred.validatePassword('Ab1!').ok, false);
    assert.equal(cred.validatePassword('Tonguyen1@', 'tonguyen1@').ok, false);
  });
  t('bản sao dùng cho Edge Function giống bản giao diện (trừ dòng marker)', () => {
    const strip = (s) => s.split('\n').slice(1).join('\n');
    const a = strip(fs.readFileSync(path.join(here, '../src/lib/credentials.js'), 'utf8'));
    const b = strip(fs.readFileSync(path.join(here, '../supabase/functions/_shared/credentials.js'), 'utf8'));
    assert.equal(a, b);
  });
  t('khóa 5 phút sau 5 lần sai, mở lại sau 5 phút, xóa khi đúng', () => {
    const mem = {}; const st = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
    const t0 = 1000000;
    for (let i = 0; i < 4; i++) assert.equal(lock.recordFailure(st, 'u1', t0).locked, false);
    assert.equal(lock.recordFailure(st, 'u1', t0).locked, true);
    assert.equal(lock.getLock(st, 'u1', t0 + 60000).locked, true);
    assert.equal(lock.getLock(st, 'u1', t0 + lock.LOCK_MS + 1).locked, false);
    assert.equal(lock.getLock(st, 'u2', t0).locked, false);
    lock.recordFailure(st, 'u3', t0); lock.clearFailures(st, 'u3');
    for (let i = 0; i < 4; i++) lock.recordFailure(st, 'u3', t0);
    assert.equal(lock.getLock(st, 'u3', t0).locked, false);
  });
  console.log('PASS (' + n + ' kiểm tra)');
}
main().catch((e) => { console.error('FAIL:', e.message); process.exit(1); });
