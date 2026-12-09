(file mới, không có đoạn cũ)

THAY BẰNG:

```js
// YÊU CẦU (KPI2): kiểm thử lõi kiểm tra hệ thống bằng client GIẢ. KPI2-MARK:41
async function main() {
  const assert = (await import('node:assert')).default;
  const { pathToFileURL } = await import('node:url');
  const path = await import('node:path');
  const here = path.dirname(path.resolve(process.argv[1]));
  const h = await import(pathToFileURL(path.join(here, '../src/lib/healthCheck.js')).href);
  globalThis.fetch = async () => ({ ok: true });
  const fake = (over = {}) => ({
    rpc: async () => over.rpc ?? { data: [{ name: 'Bảng tasks', ok: true, hint: '' }, { name: 'RLS bật', ok: false, hint: 'Bật RLS cho user a@b.com', fix: 'alter table x enable row level security;' }], error: null },
    functions: { invoke: async (fn) => (fn === 'change-username' ? { data: null, error: { message: 'x' } } : { data: { ok: true }, error: null }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { must_change_password: true }, error: null }) }) }) }),
  });
  const env = { VITE_SUPABASE_URL: 'https://abc.supabase.co', VITE_SUPABASE_ANON_KEY: 'k', VITE_SITE_URL: 'https://a.github.io/app/' };
  const r = await h.runHealthChecks(fake(), { env, origin: 'https://a.github.io/app' });
  let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok -', name); };
  t('phát hiện mục lỗi: RLS, hàm thiếu, admin chưa đổi mật khẩu', () => {
    assert.equal(r.find((x) => x.name === 'RLS bật').ok, false);
    assert.equal(r.find((x) => x.id === 'fn-change-username').ok, false);
    assert.equal(r.find((x) => x.id === 'fn-admin-manage-user').ok, true);
    assert.equal(r.find((x) => x.id === 'admin-pw').ok, false);
    assert.equal(r.find((x) => x.id === 'site-url').ok, true);
    assert.equal(h.countTodo(r), 3);
  });
  t('báo cáo xuất ra không chứa email, khóa, địa chỉ dự án', () => {
    const txt = h.formatReport(r);
    assert.ok(txt.includes('Còn 3 mục cần làm'));
    assert.ok(!/@/.test(txt) && !txt.includes('supabase.co'));
    assert.ok(h.sanitizeText('x eyJhbGciOi.eyJzdWIi.sig y').includes('[đã ẩn]'));
  });
  const bad = await h.runHealthChecks(fake({ rpc: { data: null, error: { message: 'x' } } }), { env: {}, origin: 'https://a' });
  t('thiếu env và rpc lỗi đều thành mục ✗ có lệnh sửa', () => {
    assert.equal(bad.find((x) => x.id === 'env').ok, false);
    assert.equal(bad.find((x) => x.id === 'connect'), undefined);
    assert.ok(bad.find((x) => x.id === 'rpc').fix.includes('002_auth_plans.sql'));
  });
  console.log('PASS (' + n + ' kiểm tra)');
}
main().catch((e) => { console.error('FAIL:', e.message); process.exit(1); });
