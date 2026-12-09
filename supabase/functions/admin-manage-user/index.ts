(trống, file mới)

THAY BẰNG:

```ts
// YÊU CẦU (KPI2): admin tạo/khóa/mở khóa/xóa tài khoản, đặt lại mật khẩu, đổi vai trò. KPI2-MARK:23
import {
  ROLES, adminClient, getCaller, json, normalizeUsername, preflight, readBody,
  usernameToEmail, validatePassword,
} from "../_shared/common.ts";

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  const body = await readBody(req);
  if (body.ping === true) return json({ ok: true, fn: "admin-manage-user" });
  if (req.method !== "POST") return json({ ok: false, code: "method_not_allowed" }, 405);

  try {
    const admin = adminClient();
    const caller = await getCaller(req, admin);
    if (!caller) return json({ ok: false, code: "unauthorized" }, 401);
    if (caller.role !== "admin") return json({ ok: false, code: "forbidden" }, 403);

    const action = String(body.action ?? "");
    const isRole = (r: unknown): r is (typeof ROLES)[number] => ROLES.includes(r as never);

    const countAdmins = async () => {
      const { count } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin");
      return count ?? 0;
    };

    if (action === "list_locked") {
      const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (error) return json({ ok: false, code: "list_failed" }, 500);
      const now = Date.now();
      const ids = (data?.users ?? [])
        .filter((u: any) => u.banned_until && new Date(u.banned_until).getTime() > now)
        .map((u: any) => u.id);
      return json({ ok: true, lockedIds: ids });
    }

    if (action === "create") {
      const username = normalizeUsername(body.username);
      if (!username) return json({ ok: false, code: "invalid_username" }, 400);
      if (!isRole(body.role)) return json({ ok: false, code: "invalid_role" }, 400);
      const pwErr = validatePassword(body.password, username);
      if (pwErr) return json({ ok: false, code: "weak_password", message: pwErr }, 400);

      const { data: taken } = await admin.from("profiles").select("id").eq("username", username).maybeSingle();
      if (taken) return json({ ok: false, code: "taken" }, 409);

      const { data, error } = await admin.auth.admin.createUser({
        email: usernameToEmail(username),
        password: body.password,
        email_confirm: true,
        user_metadata: { username },
      });
      if (error || !data?.user) return json({ ok: false, code: "create_failed" }, 500);

      const { error: pErr } = await admin
        .from("profiles")
        .upsert({ id: data.user.id, username, role: body.role, must_change_password: true }, { onConflict: "id" });
      if (pErr) {
        await admin.auth.admin.deleteUser(data.user.id);
        return json({ ok: false, code: "profile_failed" }, 500);
      }
      return json({ ok: true, id: data.user.id });
    }

    const userId = typeof body.userId === "string" ? body.userId : "";
    if (!userId) return json({ ok: false, code: "missing_user" }, 400);
    const { data: target } = await admin.from("profiles").select("id, username, role").eq("id", userId).maybeSingle();
    if (!target) return json({ ok: false, code: "not_found" }, 404);

    const isSelf = userId === caller.id;
    const targetIsAdmin = String(target.role) === "admin";

    if (action === "reset_password") {
      const pwErr = validatePassword(body.newPassword, target.username ? String(target.username) : undefined);
      if (pwErr) return json({ ok: false, code: "weak_password", message: pwErr }, 400);
      const { error } = await admin.auth.admin.updateUserById(userId, { password: body.newPassword });
      if (error) return json({ ok: false, code: "reset_failed" }, 500);
      await admin.from("profiles").update({ must_change_password: true }).eq("id", userId);
      return json({ ok: true });
    }

    if (action === "unlock") {
      const { error } = await admin.auth.admin.updateUserById(userId, { ban_duration: "none" });
      return error ? json({ ok: false, code: "unlock_failed" }, 500) : json({ ok: true });
    }

    if (action === "lock" || action === "delete" || action === "set_role") {
      if (isSelf) return json({ ok: false, code: "cannot_self" }, 400);
      const losesAdmin = action !== "set_role" || (isRole(body.role) && body.role !== "admin");
      if (targetIsAdmin && losesAdmin && (await countAdmins()) <= 1) {
        return json({ ok: false, code: "last_admin" }, 409);
      }
    }

    if (action === "lock") {
      const { error } = await admin.auth.admin.updateUserById(userId, { ban_duration: "876000h" });
      return error ? json({ ok: false, code: "lock_failed" }, 500) : json({ ok: true });
    }

    if (action === "set_role") {
      if (!isRole(body.role)) return json({ ok: false, code: "invalid_role" }, 400);
      const { error } = await admin.from("profiles").update({ role: body.role }).eq("id", userId);
      return error ? json({ ok: false, code: "role_failed" }, 500) : json({ ok: true });
    }

    if (action === "delete") {
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) return json({ ok: false, code: "delete_failed" }, 500);
      await admin.from("profiles").delete().eq("id", userId);
      return json({ ok: true });
    }

    return json({ ok: false, code: "unknown_action" }, 400);
  } catch {
    return json({ ok: false, code: "server_error" }, 500);
  }
});
