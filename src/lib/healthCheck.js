(file mới, không có đoạn cũ)

THAY BẰNG:

```js
// YÊU CẦU (KPI2): chạy kiểm tra hệ thống (client truyền vào, không import supabase.js), xuất kết quả đã ẩn khóa/email. KPI2-MARK:40

export const FN_NAMES = ["bootstrap-admin", "change-username", "admin-manage-user"];

export function sanitizeText(s) {
  return String(s ?? "")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[đã ẩn email]")
    .replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*/g, "[đã ẩn khóa]")
    .replace(/\bsb_(?:publishable|secret)_[A-Za-z0-9_-]+/g, "[đã ẩn khóa]")
    .replace(/https?:\/\/[a-z0-9-]+\.supabase\.co/gi, "[đã ẩn địa chỉ dự án]");
}

export function summarize(items) {
  const pending = (items || []).filter((i) => !i.ok).length;
  return { pending, text: pending ? `Còn ${pending} mục cần làm` : "Tất cả các mục đã đạt" };
}

// Văn bản để gửi nhờ hỗ trợ: chỉ tên mục, trạng thái, gợi ý (đã ẩn); KHÔNG gồm lệnh sửa.
export function exportText(items, now = new Date()) {
  const lines = [`Kiểm tra hệ thống ${now.toISOString().slice(0, 16).replace("T", " ")}`, summarize(items).text, ""];
  for (const i of items || []) {
    lines.push(`${i.ok ? "✓" : "✗"} ${sanitizeText(i.name)}`);
    if (!i.ok && i.hint) lines.push(`   ${sanitizeText(i.hint)}`);
  }
  return lines.join("\n");
}

const norm = (u) => String(u || "").replace(/#.*$/, "").replace(/\/+$/, "");

// YÊU CẦU (KPI2): các bước kiểm tra lần lượt, mỗi mục {name, ok, hint, fix, step}. KPI2-MARK:41
export async function runHealthCheck({ supabase, env = {}, origin = "", fetchImpl } = {}) {
  const items = [];
  const add = (name, ok, hint = "", fix = "", step = "") =>
    items.push({ name, ok: !!ok, hint: ok ? "" : hint, fix: ok ? "" : fix, step });

  const url = env.VITE_SUPABASE_URL;
  const key = env.VITE_SUPABASE_ANON_KEY;
  add(
    "Có đủ VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY",
    !!url && !!key,
    "Thiếu biến môi trường lúc build.",
    "Thêm vào file .env (hoặc Secrets khi deploy): VITE_SUPABASE_URL=<địa chỉ dự án> và VITE_SUPABASE_ANON_KEY=<khóa anon>",
    "buoc-8"
  );

  let reachable = false;
  if (url && key) {
    try {
      const f = fetchImpl || fetch;
      const res = await f(`${String(url).replace(/\/+$/, "")}/auth/v1/health`, { headers: { apikey: key } });
      reachable = !!res.ok;
    } catch {
      reachable = false;
    }
  }
  add("Kết nối được tới Supabase", reachable, "Không gọi được máy chủ Supabase. Kiểm tra địa chỉ dự án, mạng, hoặc dự án đang bị tạm dừng.", "", "buoc-8");

  if (!supabase) {
    add("Hàm SQL kpi_health_check", false, "Chưa có kết nối Supabase.", "", "buoc-8");
  } else {
    try {
      const { data, error } = await supabase.rpc("kpi_health_check");
      if (error || !Array.isArray(data)) {
        add("Hàm SQL kpi_health_check", false, "Chưa có hàm hoặc tài khoản hiện tại không phải admin.", "Chạy file supabase/migrations/002_auth_plans.sql trong SQL Editor.", "buoc-1");
      } else {
        add("Hàm SQL kpi_health_check", true);
        for (const d of data) {
          items.push({
            name: String(d.name ?? ""),
            ok: !!d.ok,
            hint: d.ok ? "" : String(d.hint ?? ""),
            fix: d.ok ? "" : String(d.fix ?? d.hint ?? ""),
            step: String(d.step || "buoc-1"),
          });
        }
      }
    } catch {
      add("Hàm SQL kpi_health_check", false, "Không gọi được hàm.", "Chạy file supabase/migrations/002_auth_plans.sql trong SQL Editor.", "buoc-1");
    }
  }

  let siteUrl = null;
  for (const fn of FN_NAMES) {
    let ok = false;
    try {
      const { data, error } = await supabase.functions.invoke(fn, { body: { ping: true } });
      ok = !error && data?.ok === true;
      if (ok && fn === "admin-manage-user") siteUrl = data.site_url ?? null;
    } catch {
      ok = false;
    }
    add(`Edge Function ${fn} phản hồi`, ok, "Hàm chưa được triển khai hoặc không phản hồi.", `supabase functions deploy ${fn}`, "buoc-4");
  }

  try {
    const { count, error } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin")
      .eq("must_change_password", true);
    if (error) throw error;
    add("Admin đã đổi mật khẩu khởi tạo", (count ?? 0) === 0, "Vẫn còn tài khoản admin dùng mật khẩu khởi tạo. Đăng nhập admin và đổi ở trang Tôi.", "", "buoc-5");
  } catch {
    add("Admin đã đổi mật khẩu khởi tạo", false, "Không đọc được trạng thái. Kiểm tra migration và quyền admin.", "", "buoc-1");
  }

  const siteOk = !!siteUrl && !!origin && norm(siteUrl) === norm(origin);
  add(
    "Site URL / Redirect URL khớp địa chỉ trang đang chạy",
    siteOk,
    siteUrl
      ? "Secret SITE_URL khác địa chỉ trang đang chạy. Đặt cùng giá trị ở Authentication → URL Configuration."
      : "Chưa đặt Secret SITE_URL. Đặt bằng địa chỉ trang web, đồng thời nhập cùng địa chỉ ở Authentication → URL Configuration.",
    "supabase secrets set SITE_URL=<địa chỉ trang web, không có dấu # phía sau>",
    "buoc-6"
  );

  return items;
}
