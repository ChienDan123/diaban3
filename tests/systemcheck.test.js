// YÊU CẦU (KPI2): test logic kiểm tra hệ thống bằng supabase GIẢ. KPI2-MARK:41
// Chạy từ thư mục gốc dự án: node tests/systemcheck.test.js
(async () => {
  const fs = typeof require === 'function' ? require('fs') : await import('node:fs');
  const path = typeof require === 'function' ? require('path') : await import('node:path');
  const src = fs.readFileSync(path.resolve('src/lib/systemCheck.js'), 'utf8').replace(/^export\s+/gm, '');
  const S = new Function(src + '\nreturn { runChecks, summarize, formatReport, sanitizeText, EDGE_FUNCTIONS };')();
  let fail = 0;
  const eq = (n, g, w) => { if (JSON.stringify(g) !== JSON.stringify(w)) { fail++; console.log('FAIL ' + n + ' got=' + JSON.stringify(g) + ' want=' + JSON.stringify(w)); } };

  const env = { VITE_SUPABASE_URL: 'https://abcdefgh.supabase.co', VITE_SUPABASE_ANON_KEY: 'khoa-gia' };
  const goodFetch = async () => ({ ok: true, status: 200 });
  const fakeOk = {
    rpc: async () => ({ data: [{ name: 'Bảng tasks', ok: true, hint: '' }, { name: 'Có admin', ok: false, hint: 'Chưa có admin admin@kpi.local', fix: 'select 1;' }], error: null }),
    functions: { invoke: async (n) => (n === 'change-username' ? { data: null, error: { message: 'x' } } : { data: { ok: true }, error: null }) },
  };
  let items = await S.runChecks({ supabase: fakeOk, env, origin: 'https://ten.example.com', basePath: '/kpi/', fetchFn: goodFetch });
  const byName = (n) => items.find((i) => i.name === n);
  eq('env ok', byName('Biến môi trường VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY').ok, true);
  eq('kết nối ok', byName('Kết nối tới Supabase').ok, true);
  eq('mục từ SQL', [byName('Bảng tasks').ok, byName('Có admin').ok], [true, false]);
  eq('email bị ẩn', byName('Có admin').hint.includes('@'), false);
  eq('edge ping', [byName('Edge Function bootstrap-admin').ok, byName('Edge Function change-username').ok], [true, false]);
  eq('tổng kết', S.summarize(items).failCount, 2);
  eq('cảnh báo URL', byName('Site URL / Redirect URL khớp địa chỉ trang đang chạy').status, 'warn');

  items = await S.runChecks({ supabase: { rpc: async () => ({ data: null, error: { message: 'no' } }), functions: { invoke: async () => { throw new Error('x'); } } }, env: {}, origin: 'https://a.b', fetchFn: goodFetch });
  eq('thiếu env', items[0].ok, false);
  eq('rpc lỗi', items.find((i) => i.name === 'Hàm kpi_health_check').ok, false);
  eq('ping ném lỗi không làm hỏng', items.filter((i) => i.name.startsWith('Edge')).every((i) => i.ok === false), true);

  const rep = S.formatReport(items, '2025-09-01');
  eq('báo cáo không email/khóa', /@|eyJ|abcdefgh/.test(rep), false);
  const dirty = S.sanitizeText('u=ab@kpi.local https://abcdefgh.supabase.co mật khẩu: Admin123@ eyJhbGciOi.eyJzdWIiOiIx.abcDEF');
  eq('sanitize', /@kpi|abcdefgh|Admin123|eyJ/.test(dirty), false);

  if (fail) { console.log('FAIL: ' + fail + ' lỗi'); process.exitCode = 1; } else { console.log('PASS'); }
})();
