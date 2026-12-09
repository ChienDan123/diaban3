(file mới, không có đoạn cũ)

THAY BẰNG:

```ts
// YÊU CẦU (KPI2): admin tạo/khóa/xóa tài khoản, đặt lại mật khẩu, đổi vai trò. KPI2-MARK:23
import { adminClient, fail, getCaller, json, ROLES, saveProfile, serveFn } from "../_shared/common.ts";
import { usernameToEmail, validatePassword, validateUsername } from "../_shared/credentials.js";

serveFn("admin-manage-user", async (body, req) => {
  const admin = adminClient();
  const me = await getCaller(req, admin);
  if (!me) return fail("Chưa đăng nhập", 401);
  if (me.role !== "admin") return fail("Chỉ admin được thực hiện", 403);

  const action = String(body.action ?? "");
  const id = String(body.userId ?? "");

  if (action === "list") {
    const { data: profs, error } = await admin.from("profiles").select("id, username, role, must_change_password");
    if (error) return fail("Không đọc được danh sách", 500);
    const au = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const now = new Date();
    const banned = new Map((au.data?.users ?? []).map((u: any) => [u.id, !!u.banned_until && new Date(u.banned_until) > now]));
    return json({ ok: true, users: (profs ?? []).map((p: any) => ({ ...p, banned: banned.get(p.id) ?? false })) });
  }

  if (action === "create") {
    const v = validateUsername(body.username);
    if (!v.ok) return fail(v.error as string);
    const role = String(body.role ?? "member");
    if (!ROLES.includes(role)) return fail("Vai trò không hợp lệ");
    const pw = validatePassword(body.password, v.username);
    if (!pw.ok) return fail("Mật khẩu chưa đạt: " + pw.errors.join(", "));
    const { data: dup } = await admin.from("profiles").select("id").eq("username", v.username).limit(1);
    if (dup && dup.length > 0) return fail("Tên đăng nhập đã được dùng", 409);
    const created = await admin.auth.admin.createUser({
      email: usernameToEmail(v.username)!, password: String(body.password), email_confirm: true, user_metadata: { username: v.username },
    });
    if (created.error || !created.data.user) return fail("Không tạo được tài khoản");
    try {
      await saveProfile(admin, created.data.user.id, { username: v.username, role, must_change_password: true });
    } catch (_e) {
      await admin.auth.admin.deleteUser(created.data.user.id);
      return fail("Không lưu được hồ sơ", 500);
    }
    return json({ ok: true, userId: created.data.user.id });
  }

  if (!id) return fail("Thiếu mã người dùng");
  const isSelf = id === me.id;

  if (action === "reset_password") {
    const { data: prof } = await admin.from("profiles").select("username").eq("id", id).maybeSingle();
    if (!prof) return fail("Không tìm thấy người dùng", 404);
    const pw = validatePassword(body.newPassword, prof.username);
    if (!pw.ok) return fail("Mật khẩu chưa đạt: " + pw.errors.join(", "));
    const up = await admin.auth.admin.updateUserById(id, { password: String(body.newPassword) });
    if (up.error) return fail("Không đặt lại được mật khẩu");
    await saveProfile(admin, id, { must_change_password: body.mustChange !== false });
    return json({ ok: true });
  }

  if (action === "set_role") {
    const role = String(body.role ?? "");
    if (!ROLES.includes(role)) return fail("Vai trò không hợp lệ");
    if (isSelf && role !== "admin") return fail("Không thể tự hạ quyền của chính mình");
    await saveProfile(admin, id, { role });
    return json({ ok: true });
  }

  if (action === "ban") {
    if (isSelf) return fail("Không thể tự khóa tài khoản của mình");
    const up = await admin.auth.admin.updateUserById(id, { ban_duration: body.banned === false ? "none" : "876000h" });
    if (up.error) return fail("Không đổi được trạng thái khóa");
    return json({ ok: true });
  }

  if (action === "delete") {
    if (isSelf) return fail("Không thể tự xóa tài khoản của mình");
    const del = await admin.auth.admin.deleteUser(id);
    if (del.error) return fail("Không xóa được tài khoản");
    await admin.from("profiles").delete().eq("id", id);
    return json({ ok: true });
  }

  return fail("Hành động không hợp lệ");
});
