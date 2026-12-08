// YÊU CẦU (KPI2): lõi Kiểm tra hệ thống. Nhận client Supabase và biến môi trường từ bên ngoài, không import gì. KPI2-MARK:40
// Mỗi mục: { name, ok, hint, fix, step, level }. step là mã bước trong docs/HUONG-DAN-KPI2.md.

export const EDGE_FUNCTIONS = ['bootstrap-admin', 'change-username', 'admin-manage-user'];
export const ANON_TABLES = ['profiles', 'tasks', 'plans', 'plan_items', 'progress_logs'];

// Che email, token, khóa trước khi xuất văn bản.
export function scrub(text) {
  return String(text == null ? '' : text)
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[đã ẩn]')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[đã ẩn]')
    .replace(/sb_(publishable|secret)_[A-Za-z0-9_-]+/g, '[đã ẩn]');
}

export function summarize(results) {
  const list = Array.isArray(results) ? results : [];
  const failed = list.filter((r) => !r.ok).length;
  return {
    total: list.length,
    failed,
    text: failed === 0 ? 'Hệ thống sẵn sàng' : 'Còn ' + failed + ' mục cần làm'
  };
}

// Văn bản để gửi nhờ hỗ trợ: không gồm lệnh sửa, đã che email/khóa.
export function toPlainText(results, nowIso) {
  const list = Array.isArray(results) ? results : [];
  const lines = ['KẾT QUẢ KIỂM TRA HỆ THỐNG', 'Thời điểm: ' + (nowIso || new Date().toISOString())];
  list.forEach((r) => {
    lines.push((r.ok ? '✓ ' : '✗ ') + scrub(r.name) + (r.hint ? ': ' + scrub(r.hint) : ''));
  });
  lines.push(summarize(list).text);
  return lines.join('\n');
}

async function fetchWithTimeout(url, options, ms) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), ms || 8000) : null;
  try {
    return await fetch(url, Object.assign({}, options, ctrl ? { signal: ctrl.signal } : {}));
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function stripUrl(u) {
  return String(u || '').replace(/index\.html$/, '').replace(/[#?].*$/, '').replace(/\/+$/, '');
}

// params: { supabase, env, location }  (env = import.meta.env, location = window.location)
export async function runHealthCheck(params) {
  const p = params || {};
  const env = p.env || {};
  const supabase = p.supabase;
  const loc = p.location || {};
  const out = [];
  const add = (name, ok, hint, fix, step, level) =>
    out.push({ name, ok: !!ok, hint: hint || '', fix: fix || null, step: step || null, level: level || 'error' });

  // 1. Biến môi trường
  const url = String(env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const key = String(env.VITE_SUPABASE_ANON_KEY || '');
  const missingEnv = [];
  if (!url) missingEnv.push('VITE_SUPABASE_URL');
  if (!key) missingEnv.push('VITE_SUPABASE_ANON_KEY');
  add(
    'Có đủ VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY',
    missingEnv.length === 0,
    missingEnv.length ? 'Thiếu: ' + missingEnv.join(', ') + '. Đặt trong file .env (chạy máy) hoặc Secrets của nơi đưa web lên mạng.' : 'Đã cấu hình',
    missingEnv.length ? 'VITE_SUPABASE_URL=...\nVITE_SUPABASE_ANON_KEY=...' : null,
    'cau-hinh-env'
  );
  if (missingEnv.length) return out;

  // 2 và 3. Kết nối, xác nhận email
  let settings = null;
  try {
    const res = await fetchWithTimeout(url + '/auth/v1/settings', { headers: { apikey: key } }, 8000);
    if (res.ok) settings = await res.json();
    add('Kết nối tới Supabase', res.ok, res.ok ? 'Kết nối được' : 'Máy chủ trả về mã ' + res.status + '. Kiểm tra lại địa chỉ dự án.', null, 'cau-hinh-env');
  } catch (e) {
    add('Kết nối tới Supabase', false, 'Không kết nối được. Kiểm tra mạng và VITE_SUPABASE_URL.', null, 'cau-hinh-env');
  }
  if (settings && typeof settings.mailer_autoconfirm === 'boolean') {
    add(
      'Đã tắt xác nhận email',
      settings.mailer_autoconfirm === true,
      settings.mailer_autoconfirm ? 'Đã tắt' : 'Đang bật xác nhận email: tài khoản tên đăng nhập sẽ không đăng nhập được.',
      null,
      'tat-xac-nhan-email'
    );
  }

  // 4. Các mục từ cơ sở dữ liệu
  if (supabase && supabase.rpc) {
    try {
      const res = await supabase.rpc('kpi_health_check');
      if (res.error) {
        add(
          'Hàm kpi_health_check() chạy được',
          false,
          'Chưa gọi được: chạy migration 002_auth_plans.sql, hoặc tài khoản hiện tại không phải admin.',
          'Chạy file supabase/migrations/002_auth_plans.sql trong SQL Editor',
          'chay-migration'
        );
      } else if (Array.isArray(res.data)) {
        res.data.forEach((it) => add(it.name, it.ok, it.hint, it.fix, it.step, 'error'));
      }
    } catch (e) {
      add('Hàm kpi_health_check() chạy được', false, 'Có lỗi khi gọi hàm kiểm tra.', null, 'chay-migration');
    }
  }

  // 5. Truy vấn ẩn danh thật bằng REST, không kèm phiên đăng nhập
  const exposed = [];
  for (const t of ANON_TABLES) {
    try {
      const res = await fetchWithTimeout(
        url + '/rest/v1/' + t + '?select=*&limit=1',
        { headers: { apikey: key, Authorization: 'Bearer ' + key } },
        8000
      );
      let rows = null;
      try { rows = await res.json(); } catch (e) { rows = null; }
      const blocked = res.status === 401 || res.status === 403 || res.status === 404 ||
        (res.ok && Array.isArray(rows) && rows.length === 0);
      if (!blocked) exposed.push(t);
    } catch (e) {
      /* lỗi mạng đã được báo ở mục kết nối */
    }
  }
  add(
    'Truy vấn ẩn danh thực tế bị chặn',
    exposed.length === 0,
    exposed.length ? 'Người chưa đăng nhập đọc được: ' + exposed.join(', ') : 'Người chưa đăng nhập không đọc được dữ liệu',
    exposed.length ? exposed.map((t) => 'alter table public.' + t + ' enable row level security;').join(' ') : null,
    'chay-migration'
  );

  // 6. Edge Function (chế độ ping)
  for (const fn of EDGE_FUNCTIONS) {
    let ok = false;
    try {
      const res = supabase && supabase.functions ? await supabase.functions.invoke(fn, { body: { ping: true } }) : null;
      ok = !!(res && !res.error && res.data && res.data.ok);
    } catch (e) {
      ok = false;
    }
    add(
      'Edge Function ' + fn + ' có phản hồi',
      ok,
      ok ? 'Có phản hồi' : 'Chưa phản hồi: chưa triển khai hoặc đang lỗi.',
      ok ? null : 'supabase functions deploy ' + fn,
      'deploy-ham'
    );
  }

  // 7. Địa chỉ trang đang chạy so với VITE_SITE_URL (giao diện không đọc được cấu hình của Supabase)
  const current = stripUrl((loc.origin || '') + (loc.pathname || ''));
  const expected = stripUrl(env.VITE_SITE_URL || '');
  const same = !!expected && expected === current;
  add(
    'Site URL khớp địa chỉ trang đang chạy',
    same,
    same
      ? 'Khớp: nhớ nhập đúng giá trị này ở Authentication, URL Configuration'
      : expected
        ? 'VITE_SITE_URL không khớp địa chỉ đang chạy (' + current + ').'
        : 'Chưa đặt VITE_SITE_URL. Đặt bằng địa chỉ trang đang chạy (' + current + ') và nhập cùng giá trị ở Authentication, URL Configuration.',
    'VITE_SITE_URL=' + current,
    'url-dang-nhap',
    'warn'
  );

  return out;
}
