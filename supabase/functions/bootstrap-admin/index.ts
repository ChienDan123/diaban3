// YÊU CẦU (KPI2): tạo admin đúng một lần, mật khẩu đọc từ Secret ADMIN_BOOTSTRAP_PASSWORD. KPI2-MARK:21
import { adminClient, countAdmins, fail, json, makeAppEmail, profileRow, roleFields, saveProfile, serveFn } from "../_shared/common.ts";

// YÊU CẦU (KPI2): chạy đúng một lần; admin là cờ is_admin; email đăng nhập là email giả duy nhất, tên đăng nhập nằm ở profiles. KPI2-MARK:21
// ping: serveFn (common.ts) trả { ok: true, ping } trước khi vào hàm này, nên ping không tạo gì.
serveFn("bootstrap-admin", async (body) => {
  // Tùy chọn: nếu đặt Secret ADMIN_BOOTSTRAP_KEY thì người gọi phải gửi đúng {"key": "..."}.
  const key = Deno.env.get("ADMIN_BOOTSTRAP_KEY");
  if (key && body.key !== key) return fail("Khóa khởi tạo không đúng", 403);

  const admin = adminClient();
  let existing = 0;
  try {
    existing = await countAdmins(admin, false);
  } catch (_e) {
    return fail("Chưa chạy migration hoặc bảng profiles chưa đúng", 500);
  }
  if (existing > 0) {
    return json({ ok: false, error: "Đã có tài khoản admin, hàm này chỉ chạy một lần", code: "already_bootstrapped" }, 409);
  }

  const password = Deno.env.get("ADMIN_BOOTSTRAP_PASSWORD");
  if (!password) return fail("Chưa đặt Secret ADMIN_BOOTSTRAP_PASSWORD", 500);

  const email = makeAppEmail();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { username: "admin" },
  });
  if (error || !data.user) return fail("Không tạo được tài khoản admin", 400);

  try {
    await saveProfile(admin, data.user.id, profileRow(data.user.id, "admin", { ...roleFields("member"), is_admin: true, email }, "Quản trị"));
  } catch (_e) {
    await admin.auth.admin.deleteUser(data.user.id);
    return fail("Không lưu được hồ sơ admin. Kiểm tra migration rồi chạy lại.", 500);
  }
  return json({ ok: true });
});
