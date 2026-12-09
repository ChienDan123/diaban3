// YÊU CẦU (KPI2): tạo tài khoản admin đúng một lần, mật khẩu khởi tạo đọc từ Secret ADMIN_BOOTSTRAP_PASSWORD. KPI2-MARK:21
import {
  corsHeaders,
  json,
  readBody,
  makeAdminClient,
  countAdmins,
  toFakeEmail,
  PROFILE_TABLE,
  PROFILE_ID_COL,
} from "../_shared/common.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ ok: false, message: "Phương thức không hợp lệ" }, 405);

  const body = await readBody(req);
  if (body.ping === true) return json({ ok: true, fn: "bootstrap-admin" });

  try {
    const initPw = Deno.env.get("ADMIN_BOOTSTRAP_PASSWORD");
    if (!initPw) {
      return json({ ok: false, code: "no_secret", message: "Chưa đặt Secret ADMIN_BOOTSTRAP_PASSWORD" }, 500);
    }
    const admin = makeAdminClient();

    let existing = 0;
    try {
      existing = await countAdmins(admin);
    } catch {
      return json({ ok: false, code: "db_error", message: "Không đọc được bảng hồ sơ. Hãy chạy migration trước" }, 500);
    }
    if (existing > 0) {
      return json({ ok: false, code: "already", message: "Đã có tài khoản quản trị, hàm không chạy lại" }, 409);
    }

    const { data, error } = await admin.auth.admin.createUser({
      email: toFakeEmail("admin"),
      password: initPw,
      email_confirm: true,
      user_metadata: { username: "admin" },
    });
    if (error || !data?.user) {
      return json({ ok: false, code: "create_failed", message: "Không tạo được tài khoản quản trị (tên admin có thể đã tồn tại hoặc mật khẩu Secret không đạt yêu cầu của Supabase)" }, 500);
    }

    const { error: pErr } = await admin
      .from(PROFILE_TABLE)
      .upsert(
        { [PROFILE_ID_COL]: data.user.id, username: "admin", role: "admin", must_change_password: true },
        { onConflict: PROFILE_ID_COL },
      );
    if (pErr) {
      await admin.auth.admin.deleteUser(data.user.id);
      return json({ ok: false, code: "profile_failed", message: "Không ghi được hồ sơ admin. Hãy kiểm tra migration, đã hoàn tác việc tạo tài khoản" }, 500);
    }

    return json({ ok: true, message: "Đã tạo tài khoản admin. Hãy đăng nhập và đổi mật khẩu ngay" });
  } catch (_e) {
    return json({ ok: false, message: "Lỗi hệ thống" }, 500);
  }
});
