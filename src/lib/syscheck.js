// YÊU CẦU (NC): dựng báo cáo Kiểm tra hệ thống từ kết quả trình duyệt và hàm system_check() NC-MARK:33
// YÊU CẦU (KPI2): văn bản xuất ra phải che email, token, khóa. KPI2-MARK:46
import { scrub } from './healthCheck.js';

// YÊU CẦU (KPI2): thêm kết quả ping, kpi_health_check, lệnh sửa KPI2-MARK:41
export function buildReport({ env = {}, reachable = false, session = false, ping = null, db = null, pings = [], health = null, address = '' } = {}) {
  const rows = [];
  // YÊU CẦU (KPI2): mỗi mục ✗ chỉ về đúng bước trong hướng dẫn; số bước lấy từ chính câu cách sửa. KPI2-MARK:45
    const DOC = 'docs/HUONG-DAN-KPI2.md';
    const refOf = (fix) => {
      const m = /Bước\s+(\d+)/.exec(String(fix || ''));
      return m ? `${DOC}, Bước ${m[1]}` : DOC;
    };
    const add = (ok, label, fix = '', sql = '', cmd = '') => rows.push({ status: ok ? 'ok' : 'miss', label, fix: ok ? '' : fix, sql: ok ? '' : sql, cmd: ok ? '' : cmd, ref: ok ? '' : refOf(fix) });
  const manual = (label, fix) => rows.push({ status: 'todo', label, fix, sql: '' });

  add(Boolean(env.url), 'Có VITE_SUPABASE_URL', 'Thêm VITE_SUPABASE_URL vào .env.local và vào Secrets của GitHub Actions.');
  add(Boolean(env.key), 'Có VITE_SUPABASE_ANON_KEY', 'Thêm VITE_SUPABASE_ANON_KEY vào .env.local và vào Secrets của GitHub Actions.');
  add(reachable, 'Gọi được máy chủ Supabase', 'Kiểm tra địa chỉ dự án và kết nối mạng.');
  add(session, 'Có phiên đăng nhập', 'Đăng xuất rồi đăng nhập lại.');
  add(
    Boolean(ping && ping.ok),
    'Edge Function admin-user trả lời (ping)',
    `Triển khai: supabase functions deploy admin-user --project-ref <mã-dự-án>.${ping && ping.message ? ` Lỗi: ${ping.message}` : ''}`
  );

  if (!db || db.error) {
    add(false, 'Chạy được hàm system_check() trên CSDL', `Chạy supabase/migrations/NC_001_upgrade.sql trong SQL Editor.${db && db.error ? ` Lỗi: ${db.error}` : ''}`);
  } else {
    for (const t of db.tables || []) {
      add(t.exists, `Bảng ${t.name} tồn tại`, 'Chạy supabase/migrations/NC_001_upgrade.sql.');
      if (!t.exists) continue;
      add(t.rls, `RLS bật trên ${t.name}`, 'Bật RLS cho bảng.', `alter table public.${t.name} enable row level security;`);
      add(
        t.name === 'login_attempts' || Number(t.policies) > 0,
        `${t.name} có policy (${t.policies})`,
        'Chạy lại supabase/migrations/NC_001_upgrade.sql để tạo policy.'
      );
      add(!t.anon_access, `anon không có quyền trên ${t.name}`, 'Thu hồi quyền của anon.', `revoke all on public.${t.name} from anon;`);
    }
    for (const f of db.functions || []) add(f.exists, `Hàm ${f.name} tồn tại`, 'Chạy supabase/migrations/NC_001_upgrade.sql.');
    for (const c of db.columns || []) add(c.exists, `Cột ${c.name} tồn tại`, 'Chạy supabase/migrations/NC_001_upgrade.sql.');
    for (const c of db.constraints || []) add(c.ok, `Ràng buộc ${c.name}`, 'Chạy supabase/migrations/NC_001_upgrade.sql.');
    const admins = Number(db.admin_count) || 0;
    // YÊU CẦU (KPI2): chưa có admin thì gọi bootstrap-admin, không dùng create-admin.mjs. KPI2-MARK:44
        add(admins >= 1, `Có ít nhất một admin (hiện ${admins})`, 'Đặt Secret ADMIN_BOOTSTRAP_PASSWORD rồi gọi Edge Function bootstrap-admin đúng một lần (docs/HUONG-DAN-KPI2.md).');
    if (db.admin_must_change_password) {
      manual('Admin còn phải đổi mật khẩu khởi tạo', 'Đăng nhập bằng tài khoản admin và đổi mật khẩu ở màn hình hiện ra.');
    } else {
      add(true, 'Admin đã đổi mật khẩu khởi tạo');
    }
    add(
      db.realtime_tasks,
      'Bảng tasks nằm trong publication realtime',
      'Thêm bảng vào publication.',
      'alter publication supabase_realtime add table public.tasks;'
    );
  }

  // YÊU CẦU (KPI2): mục kiểm tra KPI2, hướng dẫn ở docs/HUONG-DAN-KPI2.md KPI2-MARK:42
  for (const p of pings) {
    add(p.ok, `Edge Function ${p.name} trả lời (ping)`, 'Triển khai hàm (docs/HUONG-DAN-KPI2.md, Bước 6).', '', `supabase functions deploy ${p.name}`);
  }
  if (health && health.error) {
    add(false, 'Chạy được hàm kpi_health_check()', `Chạy supabase/migrations/002_auth_plans.sql (Bước 2). Lỗi: ${health.error}`);
  } else if (health) {
    for (const h of health) add(h.ok, h.name, h.hint, h.sql || '');
  }
  if (address) manual('Địa chỉ trang đang chạy', `Site URL và Redirect URL phải khớp: ${address} (Bước 8).`);
  manual('Đã tắt đăng ký công khai', 'Supabase > Authentication > Providers > Email: tắt "Allow new users to sign up" (hoặc Authentication > Sign In / Providers > tắt Allow new users to sign up).');
  manual('Site URL và Redirect URLs đúng', 'Supabase > Authentication > URL Configuration: Site URL = https://<tên-tài-khoản>.github.io/<tên-repo>/ ; Redirect URLs = cùng địa chỉ kèm /**.');
  // YÊU CẦU (KPI2): đúng tên Secret mà bootstrap-admin đọc. KPI2-MARK:44
    manual('Secrets của Edge Function đã đặt', 'Chạy: supabase secrets set ADMIN_BOOTSTRAP_PASSWORD=<mật-khẩu-khởi-tạo-do-bạn-tự-đặt> --project-ref <mã-dự-án>, rồi gọi bootstrap-admin một lần (docs/HUONG-DAN-KPI2.md). Khóa dịch vụ do Supabase tự cấp cho Edge Function, không dán vào mã.');
  manual('Đã triển khai Edge Function admin-user', 'Chạy: supabase functions deploy admin-user --project-ref <mã-dự-án>, rồi bấm lại Kiểm tra hệ thống.');
  return rows;
}

const MARK = { ok: '✓', miss: '✗', todo: '!' };

// YÊU CẦU (KPI2): che email, token, khóa trong văn bản xuất ra để gửi nhờ hỗ trợ. KPI2-MARK:46
export function reportText(rows) {
  return (rows || [])
    .map((r) => scrub(`${MARK[r.status] || '?'} ${r.label}${r.fix ? ` — Cách sửa: ${r.fix}` : ''}${r.sql ? ` — SQL: ${r.sql}` : ''}`))
    .join('\n');
}
