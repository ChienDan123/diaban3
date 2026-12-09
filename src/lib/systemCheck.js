// YÊU CẦU (KPI2): logic "Kiểm tra hệ thống" (thuần, nhận supabase/env qua tham số). KPI2-MARK:40
export const EDGE_FUNCTIONS = ['bootstrap-admin', 'change-username', 'admin-manage-user'];

// Xóa mọi thứ có thể là email, mã khóa, mật khẩu trước khi hiển thị/xuất báo cáo
export function sanitizeText(s) {
  return String(s === undefined || s === null ? '' : s)
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '<email-ẩn>')
    .replace(/eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}(\.[A-Za-z0-9_-]*)?/g, '<khóa-ẩn>')
    .replace(/https?:\/\/[a-z0-9-]+\.supabase\.(co|in)/gi, 'https://<dự-án>.supabase.co')
    .replace(/(mật khẩu|password|secret|key|token)\s*[:=]\s*\S+/gi, '$1: <ẩn>')
    .replace(/\b[A-Za-z0-9_-]{40,}\b/g, '<chuỗi-ẩn>');
}

function item(name, ok, hint, fix, anchor, status) {
  return { name, ok: !!ok, status: status || (ok ? 'ok' : 'fail'), hint: hint || '', fix: fix || '', anchor: anchor || '' };
}

// ctx: { supabase, env: {VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY}, origin, basePath, fetchFn }
export async function runChecks(ctx) {
  const c = ctx || {};
  const env = c.env || {};
  const supabase = c.supabase;
  const fetchFn = c.fetchFn || (typeof fetch === 'function' ? fetch : null);
  const out = [];

  const hasUrl = !!String(env.VITE_SUPABASE_URL || '').trim();
  const hasKey = !!String(env.VITE_SUPABASE_ANON_KEY || '').trim();
  out.push(item(
    'Biến môi trường VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY',
    hasUrl && hasKey,
    hasUrl && hasKey ? 'Đã có đủ.' : 'Thiếu: ' + [!hasUrl && 'VITE_SUPABASE_URL', !hasKey && 'VITE_SUPABASE_ANON_KEY'].filter(Boolean).join(', ') + '.',
    'VITE_SUPABASE_URL=https://<ma-du-an>.supabase.co\nVITE_SUPABASE_ANON_KEY=<khóa anon trong Supabase > Project Settings > API>\n(đặt trong .env.local rồi khởi động lại; trên máy chủ web thì thêm vào phần Environment Variables rồi xây dựng lại)',
    'buoc-env'
  ));

  let reachable = false;
  let reachHint = 'Không thể kiểm tra vì thiếu biến môi trường.';
  if (hasUrl && hasKey && fetchFn) {
    try {
      const base = String(env.VITE_SUPABASE_URL).replace(/\/+$/, '');
      const res = await fetchFn(base + '/auth/v1/settings', { headers: { apikey: String(env.VITE_SUPABASE_ANON_KEY) } });
      reachable = !!res && res.ok;
      reachHint = reachable ? 'Kết nối được.' : 'Máy chủ phản hồi mã ' + (res ? res.status : '?') + '. Kiểm tra lại URL và khóa anon.';
    } catch (e) {
      reachHint = 'Không kết nối được. Kiểm tra mạng, địa chỉ URL, và dự án Supabase có đang bị tạm dừng không.';
    }
  }
  out.push(item('Kết nối tới Supabase', reachable, reachHint, 'Mở Supabase > Project Settings > API, sao chép lại Project URL và anon key.', 'buoc-env'));

  if (supabase && typeof supabase.rpc === 'function') {
    let data = null;
    let err = null;
    try {
      const res = await supabase.rpc('kpi_health_check');
      data = res.data;
      err = res.error;
    } catch (e) {
      err = { message: 'ngoại lệ' };
    }
    if (err || !Array.isArray(data)) {
      out.push(item(
        'Hàm kpi_health_check',
        false,
        'Không gọi được. Cần đã chạy migration 002 và đăng nhập bằng tài khoản admin.',
        'Chạy toàn bộ tệp supabase/migrations/002_auth_plans.sql trong Supabase > SQL Editor.',
        'buoc-migration'
      ));
    } else {
      data.forEach((d) => {
        if (!d || typeof d !== 'object') return;
        out.push(item(String(d.name || 'Mục không tên'), d.ok === true, d.hint, d.fix || (d.ok === true ? '' : 'Chạy lại supabase/migrations/002_auth_plans.sql trong SQL Editor.'), d.anchor || 'buoc-migration', d.status === 'warn' ? 'warn' : undefined));
      });
    }
  } else {
    out.push(item('Hàm kpi_health_check', false, 'Chưa có đối tượng supabase để gọi.', '', 'buoc-env'));
  }

  for (const fn of EDGE_FUNCTIONS) {
    let ok = false;
    if (supabase && supabase.functions && typeof supabase.functions.invoke === 'function') {
      try {
        const res = await supabase.functions.invoke(fn, { body: { ping: true } });
        ok = !res.error && !!res.data && res.data.ok === true;
      } catch (e) {
        ok = false;
      }
    }
    out.push(item(
      'Edge Function ' + fn,
      ok,
      ok ? 'Có phản hồi.' : 'Không có phản hồi. Có thể chưa triển khai.',
      'supabase functions deploy ' + fn,
      'buoc-edge'
    ));
  }

  const origin = c.origin || '';
  out.push(item(
    'Site URL / Redirect URL khớp địa chỉ trang đang chạy',
    false,
    'Giao diện không đọc được cấu hình này. Hãy tự đối chiếu: địa chỉ đang chạy là ' + origin + (c.basePath || '') + '.',
    'Supabase > Authentication > URL Configuration: đặt Site URL = ' + origin + (c.basePath || '') + ' và thêm vào Redirect URLs.',
    'buoc-url',
    'warn'
  ));

  return out.map((i) => ({ ...i, name: sanitizeText(i.name), hint: sanitizeText(i.hint), fix: sanitizeText(i.fix) }));
}

export function summarize(items) {
  const list = Array.isArray(items) ? items : [];
  const failCount = list.filter((i) => i.status === 'fail').length;
  const warnCount = list.filter((i) => i.status === 'warn').length;
  const text = failCount === 0 ? 'Tất cả mục bắt buộc đã đạt.' : 'Còn ' + failCount + ' mục cần làm';
  return { failCount, warnCount, text: warnCount ? text + ' · ' + warnCount + ' mục cần tự xác nhận' : text };
}

// Văn bản để gửi nhờ hỗ trợ: KHÔNG chứa khóa, mật khẩu, email
export function formatReport(items, when) {
  const list = Array.isArray(items) ? items : [];
  const s = summarize(list);
  const lines = ['BÁO CÁO KIỂM TRA HỆ THỐNG' + (when ? ' (' + when + ')' : ''), s.text, ''];
  list.forEach((i) => {
    const mark = i.status === 'ok' ? '✓' : (i.status === 'warn' ? '!' : '✗');
    lines.push(mark + ' ' + i.name + (i.hint ? ' — ' + i.hint : ''));
  });
  return sanitizeText(lines.join('\n'));
}
