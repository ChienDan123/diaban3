// YÊU CẦU (KPI2): quản lý tài khoản (chỉ admin): liệt kê, tạo, khóa, mở khóa, xóa, đặt lại mật khẩu, đổi vai trò. KPI2-MARK:23
import {
  adminClient, corsHeaders, getCaller, json, normalizeUsername, readBody, ROLES, usernameToEmail, validatePassword,
} from "../_shared/common.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ ok: false, error: "Phương thức không hợp lệ." }, 405);

  // YÊU CẦU (KPI2): chế độ ping viết theo body.ping để khớp Kiểm tra hệ thống và test. KPI2-MARK:23
  const body = await readBody(req);
  const b = body;
  if (body.ping === true) return json({ ok: true, ping: true, function: "admin-manage-user" });

  const admin = adminClient();
  const caller = await getCaller(req, admin);
  if (!caller) return json({ ok: false, error: "Chưa đăng nhập." }, 401);
  if (caller.role !== "admin") return json({ ok: false, error: "Chỉ Quản trị mới dùng được chức năng này." }, 403);

  async function countAdmins(): Promise<number> {
    const { count } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin");
    return count ?? 0;
  }
  async function targetProfile(id: unknown) {
    if (typeof id !== "string" || !id) return null;
    const { data } = await admin.from("profiles").select("id, username, role").eq("id", id).maybeSingle();
    return data;
  }

  const action = String(b.action ?? "");

  if (action === "list") {
    const { data: profs, error } = await admin.from("profiles").select("id, username, role, must_change_password").order("username");
    if (error) return json({ ok: false, error: "Không đọc được danh sách." }, 500);
    const { data: lu } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const locked = new Map<string, boolean>();
    for (const u of lu?.users ?? []) {
      const until = (u as any).banned_until;
      locked.set(u.id, !!until && new Date(until).getTime() > Date.now());
    }
    return json({
      ok: true,
      users: (profs ?? []).map((p: any) => ({
        id: p.id, username: p.username, role: p.role,
        must_change_password: !!p.must_change_password, locked: locked.get(p.id) === true,
      })),
    });
  }

  if (action === "create") {
    const uname = normalizeUsername(b.username);
    if (!uname) return json({ ok: false, error: "Tên đăng nhập gồm 3-30 ký tự không dấu." }, 400);
    if (!ROLES.includes(String(b.role))) return json({ ok: false, error: "Vai trò không hợp lệ." }, 400);
    const pwErr = validatePassword(b.password, uname);
    if (pwErr) return json({ ok: false, error: pwErr }, 400);
    const { data: dup } = await admin.from("profiles").select("id").eq("username", uname).maybeSingle();
    if (dup) return json({ ok: false, error: "Tên đăng nhập đã được dùng." }, 409);
    const { data: cu, error: cErr } = await admin.auth.admin.createUser({
      email: usernameToEmail(uname), password: String(b.password), email_confirm: true,
    });
    if (cErr || !cu?.user) return json({ ok: false, error: "Không tạo được tài khoản." }, 500);
    const { error: pErr } = await admin.from("profiles").upsert(
      { id: cu.user.id, username: uname, role: String(b.role), must_change_password: true },
      { onConflict: "id" },
    );
    if (pErr) {
      await admin.auth.admin.deleteUser(cu.user.id);
      return json({ ok: false, error: "Không ghi được hồ sơ." }, 500);
    }
    return json({ ok: true, id: cu.user.id, username: uname });
  }

  const target = await targetProfile(b.user_id);
  if (!target) return json({ ok: false, error: "Không tìm thấy tài khoản." }, 404);
  const isLastAdmin = target.role === "admin" && (await countAdmins()) <= 1;

  if (action === "set_role") {
    if (!ROLES.includes(String(b.role))) return json({ ok: false, error: "Vai trò không hợp lệ." }, 400);
    if (isLastAdmin && b.role !== "admin") return json({ ok: false, error: "Phải còn ít nhất một Quản trị." }, 409);
    const { error } = await admin.from("profiles").update({ role: String(b.role) }).eq("id", target.id);
    return error ? json({ ok: false, error: "Không đổi được vai trò." }, 500) : json({ ok: true });
  }

  if (action === "lock" || action === "unlock") {
    if (action === "lock" && (target.id === caller.id || isLastAdmin)) {
      return json({ ok: false, error: "Không thể khóa chính mình hoặc Quản trị cuối cùng." }, 409);
    }
    const { error } = await admin.auth.admin.updateUserById(target.id, { ban_duration: action === "lock" ? "876000h" : "none" });
    return error ? json({ ok: false, error: "Không thực hiện được." }, 500) : json({ ok: true });
  }

  if (action === "reset_password") {
    const pwErr = validatePassword(b.password, target.username ?? "");
    if (pwErr) return json({ ok: false, error: pwErr }, 400);
    const { error } = await admin.auth.admin.updateUserById(target.id, { password: String(b.password) });
    if (error) return json({ ok: false, error: "Không đặt lại được mật khẩu." }, 500);
    await admin.from("profiles").update({ must_change_password: true }).eq("id", target.id);
    return json({ ok: true });
  }

  if (action === "delete") {
    if (target.id === caller.id || isLastAdmin) {
      return json({ ok: false, error: "Không thể xóa chính mình hoặc Quản trị cuối cùng." }, 409);
    }
    const { error: pErr } = await admin.from("profiles").delete().eq("id", target.id);
    if (pErr) return json({ ok: false, error: "Không xóa được vì còn dữ liệu liên quan. Hãy dùng chức năng Khóa." }, 409);
    const { error: aErr } = await admin.auth.admin.deleteUser(target.id);
    return aErr ? json({ ok: false, error: "Không xóa được tài khoản đăng nhập." }, 500) : json({ ok: true });
  }

  return json({ ok: false, error: "Thao tác không hợp lệ." }, 400);
});
