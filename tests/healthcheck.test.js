// YÊU CẦU (KPI2): test phần thuần của Kiểm tra hệ thống (che dữ liệu, đếm mục, xuất văn bản). KPI2-MARK:41
// Chạy: node tests/healthcheck.test.js
(async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const assertMod = await import('node:assert/strict');
  const assert = assertMod.default;
  const root = path.resolve(path.dirname(process.argv[1]), '..');
  const src = fs.readFileSync(path.join(root, 'src', 'lib', 'healthCheck.js'), 'utf8');
  const body = src.replace(/^export\s+/gm, '') + '\nreturn { scrub, summarize, toPlainText, runHealthCheck };';
  const H = new Function(body)();

  let failed = 0;
  function t(name, fn) {
    try { fn(); console.log('ok - ' + name); } catch (e) { failed++; console.log('FAIL - ' + name + ': ' + e.message); }
  }
  const sample = [
    { name: 'Mục A', ok: true, hint: 'Tốt', fix: 'select 1;' },
    { name: 'Mục B', ok: false, hint: 'Lỗi với tai.khoan@kpi.local', fix: 'alter table public.x enable row level security;' },
    { name: 'Mục C', ok: false, hint: 'Khóa eyJhbGciOi.abc123.def456 lộ', fix: null }
  ];

  t('che email và token', () => {
    assert.equal(H.scrub('a@b.com'), '[đã ẩn]');
    assert.ok(!H.scrub('x eyJhbGciOi.abc123.def456 y').includes('eyJ'));
    assert.ok(!H.scrub('sb_publishable_abcDEF123').includes('sb_publishable'));
  });

  t('tổng kết: Còn N mục cần làm', () => {
    assert.equal(H.summarize(sample).failed, 2);
    assert.equal(H.summarize(sample).text, 'Còn 2 mục cần làm');
    assert.equal(H.summarize([{ name: 'A', ok: true }]).text, 'Hệ thống sẵn sàng');
  });

  t('văn bản xuất ra không chứa email, khóa, lệnh sửa', () => {
    const txt = H.toPlainText(sample, '2026-01-01T00:00:00.000Z');
    assert.ok(txt.includes('✓ Mục A') && txt.includes('✗ Mục B'));
    assert.ok(!txt.includes('@') && !txt.includes('eyJ') && !txt.includes('alter table'));
    assert.ok(txt.includes('Còn 2 mục cần làm'));
  });

  t('thiếu biến môi trường thì dừng sớm và báo ✗', async () => {
    const r = await H.runHealthCheck({ env: {}, supabase: null, location: {} });
    assert.equal(r.length, 1);
    assert.equal(r[0].ok, false);
    assert.ok(r[0].hint.includes('VITE_SUPABASE_URL'));
  });

  await new Promise((r) => setTimeout(r, 50));
  if (failed) { console.log('FAIL'); process.exit(1); }
  console.log('PASS');
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
