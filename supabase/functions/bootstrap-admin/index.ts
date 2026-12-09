// YÊU CẦU (KPI2): tạo tài khoản admin đúng một lần; mật khẩu đọc từ Secret ADMIN_BOOTSTRAP_PASSWORD. KPI2-MARK:21
import { adminClient, corsHeaders, json, readBody, usernameToEmail, validatePassword } from "../_shared/common.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ ok: false, error: "Phương thức không hợp lệ." }, 405);

  const body = await readBody(req);
  if (body.ping === true) return json({ ok: true, ping: true, function: "bootstrap-admin" });

  const password = Deno.env.get("ADMIN_BOOTSTRAP_PASSWORD");
  if (!password) return json({ ok: false, error: "Chưa đặt Secret ADMIN_BOOTSTRAP_PASSWORD." }, 500);
  if (validatePassword(password, "admin")) {
    return json({ ok: false, error: "Mật khẩu trong Secret chưa đủ mạnh (8 ký tự, có chữ hoa, chữ thường, số, ký tự đặc biệt)." }, 500);
  }

  const admin = adminClient();
  const { count, error: cErr } = await admin
    .from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin");
  if (cErr) return json({ ok: false, error: "Không đọc được bảng profiles. Hãy chạy migration trước." }, 500);
  // YÊU CẦU (KPI2): trả mã already_bootstrapped khi đã có admin để giao diện nhận biết. KPI2-MARK:21
  if ((count ?? 0) > 0) return json({ ok: false, code: "already_bootstrapped", error: "Đã có tài khoản admin. Hàm này chỉ chạy một lần." }, 409);

  const { data: created, error: uErr } = await admin.auth.admin.createUser({
    email: usernameToEmail("admin"),
    password,
    email_confirm: true,
  });
  if (uErr || !created?.user) {
    return json({ ok: false, error: "Không tạo được tài khoản. Nếu tên admin đã tồn tại trong Authentication, hãy xóa nó rồi chạy lại." }, 409);
  }

  const { error: pErr } = await admin.from("profiles").upsert(
    { id: created.user.id, username: "admin", role: "admin", must_change_password: true },
    { onConflict: "id" },
  );
  if (pErr) {
    await admin.auth.admin.deleteUser(created.user.id);
    return json({ ok: false, error: "Không ghi được hồ sơ admin. Kiểm tra migration đã chạy chưa." }, 500);
  }

  return json({ ok: true, username: "admin", must_change_password: true });
});
