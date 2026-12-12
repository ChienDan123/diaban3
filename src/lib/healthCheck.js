// YÊU CẦU (KPI2): lõi nút "Kiểm tra hệ thống" (nhận client Supabase qua tham số, không import cấu hình cũ). KPI2-MARK:40
const REQUIRED_ENV = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'];
// YÊU CẦU (KPI2): xuất danh sách Edge Function để test và nơi khác dùng chung. KPI2-MARK:25
export const EDGE_FUNCTIONS = ['bootstrap-admin', 'change-username', 'admin-manage-user'];
const FUNCTIONS = EDGE_FUNCTIONS;

// YÊU CẦU (KPI2): mỗi mục kèm mã bước để bảng kiểm tra mở đúng chỗ trong hướng dẫn. KPI2-MARK:43
const STEP_CODES = { '#buoc-1': 'cau-hinh-env', '#buoc-2': 'chay-migration', '#buoc-3': 'url-dang-nhap', '#buoc-4': 'tat-xac-nhan-email', '#buoc-5': 'deploy-ham' };
const mk = (id, name, ok, hint, extra = {}) => ({ id, name, ok, hint: hint || '', fix: null, doc: null, step: extra.doc ? STEP_CODES[extra.doc] || extra.doc.slice(1) : null, ...extra });

async function safe(fn, onFail) {
  try { return await fn(); } catch (e) { return onFail(e); }
}

// env: truyền import.meta.env; origin: window.location.origin; trả về mảng {id,name,ok,hint,fix,doc}
export async function runHealthChecks(supabase, { env = {}, origin = '' } = {}) {
  const out = [];
  const missing = REQUIRED_ENV.filter((k) => !env[k]);
  out.push(mk('env', 'Có đủ VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY', missing.length === 0,
    missing.length ? 'Thiếu: ' + missing.join(', ') + '. Thêm vào file .env và vào biến môi trường nơi triển khai.' : '',
    { fix: 'VITE_SUPABASE_URL=https://<mã-dự-án>.supabase.co\nVITE_SUPABASE_ANON_KEY=<khóa anon>', doc: '#buoc-1' }));

  if (!missing.length) {
    out.push(await safe(async () => {
      const res = await fetch(env.VITE_SUPABASE_URL.replace(/\/$/, '') + '/auth/v1/health', { headers: { apikey: env.VITE_SUPABASE_ANON_KEY } });
      return mk('connect', 'Kết nối được tới Supabase', res.ok, res.ok ? '' : 'Máy chủ trả lỗi. Kiểm tra địa chỉ dự án và dự án có đang bị tạm dừng không.', { doc: '#buoc-1' });
    }, () => mk('connect', 'Kết nối được tới Supabase', false, 'Không kết nối được. Kiểm tra mạng và VITE_SUPABASE_URL.', { doc: '#buoc-1' })));
  }

  const rpc = await safe(() => supabase.rpc('kpi_health_check'), () => ({ error: true }));
  if (rpc.error || !Array.isArray(rpc.data)) {
    out.push(mk('rpc', 'Hàm kiểm tra cơ sở dữ liệu kpi_health_check', false,
      'Chưa có hàm này hoặc tài khoản hiện tại không phải admin. Chạy migration 002.',
      { fix: 'Dán nội dung supabase/migrations/002_auth_plans.sql vào SQL Editor rồi chạy.', doc: '#buoc-2' }));
  } else {
    rpc.data.forEach((d, i) => out.push(mk('db' + i, String(d.name), !!d.ok, d.hint, { fix: d.fix || null, doc: '#buoc-2' })));
  }

  for (const fn of FUNCTIONS) {
    out.push(await safe(async () => {
      const { data, error } = await supabase.functions.invoke(fn, { body: { ping: true } });
      const ok = !error && !!data && data.ok === true;
      return mk('fn-' + fn, 'Edge Function ' + fn + ' phản hồi', ok, ok ? '' : 'Chưa triển khai hoặc đang lỗi.',
        { fix: 'supabase functions deploy ' + fn, doc: '#buoc-5' });
    }, () => mk('fn-' + fn, 'Edge Function ' + fn + ' phản hồi', false, 'Chưa triển khai hoặc đang lỗi.',
      { fix: 'supabase functions deploy ' + fn, doc: '#buoc-5' })));
  }

  out.push(await safe(async () => {
    const { data, error } = await supabase.from('profiles').select('must_change_password').eq('username', 'admin').maybeSingle();
    if (error || !data) return mk('admin-pw', 'Admin đã đổi mật khẩu khởi tạo', false, 'Không đọc được hồ sơ admin. Gọi bootstrap-admin nếu chưa tạo.', { doc: '#buoc-6' });
    return mk('admin-pw', 'Admin đã đổi mật khẩu khởi tạo', !data.must_change_password, data.must_change_password ? 'Admin chưa đổi mật khẩu khởi tạo. Đăng nhập admin và đổi ngay.' : '', { doc: '#buoc-6' });
  }, () => mk('admin-pw', 'Admin đã đổi mật khẩu khởi tạo', false, 'Không kiểm tra được.', { doc: '#buoc-6' })));

  const norm = (u) => String(u || '').split('#')[0].replace(/\/+$/, '');
  const expected = norm(env.VITE_SITE_URL);
  if (!expected) {
    out.push(mk('site-url', 'Site URL / Redirect URL khớp địa chỉ trang đang chạy', false,
      'Chưa khai báo VITE_SITE_URL nên không đối chiếu tự động được. Hãy tự kiểm tra Authentication > URL Configuration có chứa ' + origin,
      { fix: 'VITE_SITE_URL=' + origin, doc: '#buoc-3' }));
  } else {
    const ok = expected === norm(origin);
    out.push(mk('site-url', 'Site URL / Redirect URL khớp địa chỉ trang đang chạy', ok, ok ? '' : 'VITE_SITE_URL khác địa chỉ đang chạy (' + origin + ').', { fix: 'VITE_SITE_URL=' + origin, doc: '#buoc-3' }));
  }
  return out;
}

// YÊU CẦU (KPI2): syscheck.js nhập scrub từ file này, trước đây không có export nên nạp bị lỗi. KPI2-MARK:48
// YÊU CẦU (KPI2): scrub tự đủ, không phụ thuộc hàm chưa khai báo; che email, khóa, mật khẩu trong văn bản xuất ra. KPI2-MARK:49
// YÊU CẦU (KPI2): scrub dùng chung sanitizeText (che email, JWT, địa chỉ dự án) rồi che thêm khóa và mật khẩu, cùng chuỗi `[đã ẩn]`. KPI2-MARK:49
export const scrub = (text) =>
  sanitizeText(
    String(text == null ? '' : text)
      .replace(/\b(Bearer)\s+[A-Za-z0-9._~+\/=-]{12,}/gi, '$1 [đã ẩn]')
      .replace(/\b(?:sb_secret|sb_publishable|sbp)_[A-Za-z0-9_-]{8,}/g, '[đã ẩn]')
      .replace(/\b[A-Fa-f0-9]{32,}\b/g, '[đã ẩn]')
      .replace(/(\b(?:password|passwd|pwd|secret|token|apikey|api_key))\s*[=:]\s*[^\s<>"']+/gi, '$1=[đã ẩn]')
  );

// YÊU CẦU (KPI2): ba hàm mà SystemCheckPanel.jsx đang gọi; thiếu biến môi trường thì chỉ báo đúng mục đó. KPI2-MARK:43
export async function runHealthCheck({ supabase = null, env = {}, location = {} } = {}) {
  const origin = String(location.origin || '') + String(location.pathname || '');
  const items = await runHealthChecks(supabase, { env, origin });
  return REQUIRED_ENV.every((k) => env[k]) ? items : items.slice(0, 1);
}

export function summarize(results) {
  const todo = countTodo(results);
  return { todo, text: todo ? 'Còn ' + todo + ' mục cần làm' : 'Tất cả mục đã đạt' };
}

export function toPlainText(results, when = new Date().toISOString()) {
  return scrub(formatReport(results) + '\nThời điểm: ' + when);
}

export function countTodo(results) {
  return results.filter((r) => !r.ok).length;
}

// Loại email, mã JWT và địa chỉ dự án khỏi văn bản xuất ra.
export function sanitizeText(text) {
  return String(text)
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[đã ẩn]')
    .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[đã ẩn]')
    .replace(/https?:\/\/[^\s]*supabase\.co[^\s]*/gi, '[địa chỉ dự án]');
}

export function formatReport(results) {
  const lines = ['KẾT QUẢ KIỂM TRA HỆ THỐNG', 'Còn ' + countTodo(results) + ' mục cần làm', ''];
  results.forEach((r) => lines.push((r.ok ? '✓ ' : '✗ ') + r.name + (r.ok || !r.hint ? '' : ' — ' + r.hint)));
  return sanitizeText(lines.join('\n'));
}
