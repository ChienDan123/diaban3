// YÊU CẦU (KPI2): admin tạo/khóa/xóa tài khoản, đặt lại mật khẩu, đổi vai trò. KPI2-MARK:23
import { adminClient, countAdmins, fail, getCaller, json, makeAppEmail, normalizeUsername, passwordProblem, profileRow, roleFields, ROLES, saveProfile, serveFn, type Admin } from "../_shared/common.ts";

// YÊU CẦU (KPI2): chỉ admin (cờ is_admin) được gọi; vai trò là giá trị thật của profiles; luôn còn ít nhất một admin đang hoạt động. KPI2-MARK:23
// ping: serveFn (common.ts) trả { ok: true, ping } trước khi vào hàm này, không cần đăng nhập.
async function isLastAdmin(admin: Admin, id: string): Promise<boolean> {
  const { data } = await admin.from("profiles").select("is_admin").eq("id", id).maybeSingle();
  if (!data || data.is_admin !== true) return false;
  return (await countAdmins(admin)) <= 1;
}

serveFn("admin-manage-user", async (body, req) => {
  const admin = adminClient();
  const caller = await getCaller(req, admin);
  if (!caller) return fail("Chưa đăng nhập", 401);
  if (!caller.isAdmin) return json({ error: "forbidden" }, 403);

  // YÊU CẦU (KPI2): nhận thêm user_id và lock/unlock mà AdminUsers.jsx đang gửi; tên cũ userId, ban vẫn dùng được. KPI2-MARK:23
  const rawAction = String(body.action ?? "");
  const action = rawAction === "lock" || rawAction === "unlock" ? "ban" : rawAction;
  const id = String(body.userId ?? body.user_id ?? "");

  if (action === "list") {
    const { data: profs, error } = await admin.from("profiles").select("id, username, role, is_admin, active, disabled, must_change_password");
    if (error) return fail("Không đọc được danh sách", 500);
    const au = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const now = Date.now();
    const banned = new Map<string, boolean>();
    for (const u of au.data?.users ?? []) banned.set(u.id, !!u.banned_until && Date.parse(u.banned_until) > now);
    // YÊU CẦU (KPI2): thêm trường locked cho giao diện quản lý tài khoản; giữ nguyên banned. KPI2-MARK:23
    return json({
      ok: true,
      users: (profs ?? []).map((p) => {
        const b = banned.get(p.id) ?? false;
        return { ...p, banned: b, locked: b || p.disabled === true };
      }),
    });
  }

  if (action === "create") {
    const username = normalizeUsername(body.username);
    if (!username) return fail("Tên đăng nhập gồm 3–30 ký tự: chữ thường không dấu, số, dấu chấm hoặc gạch dưới");
    const role = String(body.role ?? "member");
    if (!ROLES.includes(role)) return fail("Vai trò không hợp lệ");
    const password = String(body.password ?? "");
    const problem = passwordProblem(password, username);
    if (problem) return fail("Mật khẩu chưa đạt: cần " + problem);
    const { data: dup } = await admin.from("profiles").select("id").eq("username", username).limit(1);
    if (dup && dup.length > 0) return fail("Tên đăng nhập đã được dùng", 409);
    const email = makeAppEmail();
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { username } });
    if (error || !data.user) return fail("Không tạo được tài khoản");
    const fields = { ...roleFields(role, body.isAdmin === true), email };
    const fullName = String(body.fullName ?? "").trim() || username;
    try {
      await saveProfile(admin, data.user.id, profileRow(data.user.id, username, fields, fullName));
    } catch (_e) {
      await admin.auth.admin.deleteUser(data.user.id);
      return fail("Không lưu được hồ sơ", 500);
    }
    return json({ ok: true, userId: data.user.id });
  }

  if (!id) return fail("Thiếu mã người dùng");
  const isSelf = id === caller.id;

  if (action === "reset_password") {
    const { data: prof } = await admin.from("profiles").select("username").eq("id", id).maybeSingle();
    if (!prof) return fail("Không tìm thấy người dùng", 404);
    // YÊU CẦU (KPI2): nhận thêm trường password mà AdminUsers.jsx gửi khi đặt lại mật khẩu. KPI2-MARK:23
    const newPassword = String(body.newPassword ?? body.password ?? "");
    const problem = passwordProblem(newPassword, prof.username);
    if (problem) return fail("Mật khẩu chưa đạt: cần " + problem);
    const up = await admin.auth.admin.updateUserById(id, { password: newPassword });
    if (up.error) return fail("Không đặt lại được mật khẩu");
    await saveProfile(admin, id, { must_change_password: body.mustChange !== false });
    return json({ ok: true });
  }

  if (action === "set_role") {
    const role = String(body.role ?? "");
    if (!ROLES.includes(role)) return fail("Vai trò không hợp lệ");
    if (body.isAdmin === false) {
      if (isSelf) return fail("Không thể tự hạ quyền admin của chính mình");
      if (await isLastAdmin(admin, id)) return fail("Phải còn ít nhất một admin đang hoạt động", 409);
    }
    await saveProfile(admin, id, roleFields(role, typeof body.isAdmin === "boolean" ? body.isAdmin : undefined));
    return json({ ok: true });
  }

  if (action === "ban") {
    if (isSelf) return fail("Không thể tự khóa tài khoản của mình");
    // YÊU CẦU (KPI2): lock khóa, unlock mở khóa; nếu gọi bằng ban thì vẫn theo body.banned như cũ. KPI2-MARK:23
    const ban = rawAction === "unlock" ? false : rawAction === "lock" ? true : body.banned !== false;
    if (ban && (await isLastAdmin(admin, id))) return fail("Phải còn ít nhất một admin đang hoạt động", 409);
    const up = await admin.auth.admin.updateUserById(id, { ban_duration: ban ? "876000h" : "none" });
    if (up.error) return fail("Không đổi được trạng thái khóa");
    // YÊU CẦU (KPI2): đồng bộ cờ khóa trong hồ sơ để giao diện và RLS cũng chặn. KPI2-MARK:26
    await saveProfile(admin, id, { disabled: ban });
    return json({ ok: true });
  }

  if (action === "delete") {
    if (isSelf) return fail("Không thể tự xóa tài khoản của mình");
    if (await isLastAdmin(admin, id)) return fail("Phải còn ít nhất một admin đang hoạt động", 409);
    const del = await admin.auth.admin.deleteUser(id);
    if (del.error) return fail("Không xóa được tài khoản");
    await admin.from("profiles").delete().eq("id", id);
    return json({ ok: true });
  }

  return fail("Hành động không hợp lệ");
});
