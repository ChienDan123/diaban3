(file mới, không có đoạn cũ)

THAY BẰNG:

```ts
// YÊU CẦU (KPI2): tạo admin đúng một lần, mật khẩu đọc từ Secret ADMIN_BOOTSTRAP_PASSWORD. KPI2-MARK:21
import { adminClient, fail, json, saveProfile, serveFn } from "../_shared/common.ts";
import { usernameToEmail } from "../_shared/credentials.js";

serveFn("bootstrap-admin", async (body) => {
  // Tùy chọn: nếu đặt Secret ADMIN_BOOTSTRAP_KEY thì người gọi phải gửi đúng {"key": "..."}.
  const key = Deno.env.get("ADMIN_BOOTSTRAP_KEY");
  if (key && body.key !== key) return fail("Khóa khởi tạo không đúng", 403);

  const admin = adminClient();
  const { data: existing, error: e1 } = await admin.from("profiles").select("id").eq("role", "admin").limit(1);
  if (e1) return fail("Chưa chạy migration hoặc bảng profiles chưa đúng", 500);
  if (existing && existing.length > 0) return fail("Đã có tài khoản admin, hàm này chỉ chạy một lần", 409);

  const password = Deno.env.get("ADMIN_BOOTSTRAP_PASSWORD");
  if (!password) return fail("Chưa đặt Secret ADMIN_BOOTSTRAP_PASSWORD", 500);

  const created = await admin.auth.admin.createUser({
    email: usernameToEmail("admin")!,
    password,
    email_confirm: true,
    user_metadata: { username: "admin" },
  });
  if (created.error || !created.data.user) return fail("Không tạo được tài khoản admin (có thể đã tồn tại)", 400);

  try {
    await saveProfile(admin, created.data.user.id, { username: "admin", role: "admin", must_change_password: true });
  } catch (_e) {
    await admin.auth.admin.deleteUser(created.data.user.id);
    return fail("Không lưu được hồ sơ admin. Kiểm tra migration rồi chạy lại.", 500);
  }
  return json({ ok: true });
});
