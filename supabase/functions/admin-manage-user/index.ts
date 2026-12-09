// deno-lint-ignore-file no-explicit-any
// YÊU CẦU (KPI2): admin tạo/khóa/mở khóa/xóa tài khoản, đặt lại mật khẩu, đổi vai trò, liệt kê. KPI2-MARK:23
import {
  corsHeaders,
  json,
  readBody,
  makeAdminClient,
  getCaller,
  countAdmins,
  normalizeUsername,
  checkPassword,
  toFakeEmail,
  ROLES,
  PROFILE_TABLE,
  PROFILE_ID_COL,
} from "../_shared/common.ts";

const isRole = (r: string) => (ROLES as readonly string[]).includes(r);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ ok: false, message: "Phương thức không hợp lệ" }, 405);

  const body = await readBody(req);
  if (body.ping === true || body.action === "ping") return json({ ok: true, fn: "admin-manage-user" });

  try {
    const admin = makeAdminClient();
    const caller = await getCaller(req, admin);
    if (!caller) return json({ ok: false, message: "Chưa đăng nhập" }, 401);
    if (caller.role !== "admin") return json({ ok: false, message: "Chỉ quản trị mới được thực hiện" }, 403);

    const action = String(body.action ?? "");
    const userId = String(body.user_id ?? "");

    const getProfile = async (id: string): Promise<any> => {
      const { data } = await admin
        .from(PROFILE_TABLE)
        .select(`${PROFILE_ID_COL}, username, role`)
        .eq(PROFILE_ID_COL, id)
        .maybeSingle();
      return data;
    };

    if (action === "list") {
      const { data: profs } = await admin
        .from(PROFILE_TABLE)
        .select(`${PROFILE_ID_COL}, username, role, must_change_password`);
      const { data: ul } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      const now = new Date();
      const locked = new Map<string, boolean>(
        (ul?.users ?? []).map((u: any) => [u.id, !!u.banned_until && new Date(u.banned_until) > now]),
      );
      const users = ((profs ?? []) as any[]).map((p) => ({
        id: p[PROFILE_ID_COL],
        username: p.username,
        role: p.role,
        must_change_password: !!p.must_change_password,
        locked: locked.get(p[PROFILE_ID_COL]) ?? false,
      }));
      return json({ ok: true, users });
    }

    if (action === "create") {
      const username = normalizeUsername(body.username);
      if (!username) return json({ ok: false, message: "Tên đăng nhập 3–30 ký tự, chỉ gồm chữ thường không dấu, số, dấu chấm, gạch dưới, gạch ngang" }, 400);
      const role = String(body.role ?? "member");
      if (!isRole(role)) return json({ ok: false, message: "Vai trò không hợp lệ" }, 400);
      const pwErr = checkPassword(body.password, username);
      if (pwErr) return json({ ok: false, message: pwErr }, 400);

      const { data: dup } = await admin.from(PROFILE_TABLE).select(PROFILE_ID_COL).eq("username", username).maybeSingle();
      if (dup) return json({ ok: false, message: "Tên đăng nhập này đã được dùng" }, 409);

      const { data, error } = await admin.auth.admin.createUser({
        email: toFakeEmail(username),
        password: String(body.password),
        email_confirm: true,
        user_metadata: { username },
      });
      if (error || !data?.user) return json({ ok: false, message: "Không tạo được tài khoản" }, 500);

      const { error: pErr } = await admin
        .from(PROFILE_TABLE)
        .upsert(
          { [PROFILE_ID_COL]: data.user.id, username, role, must_change_password: true },
          { onConflict: PROFILE_ID_COL },
        );
      if (pErr) {
        await admin.auth.admin.deleteUser(data.user.id);
        return json({ ok: false, message: "Không ghi được hồ sơ, đã hoàn tác" }, 500);
      }
      return json({ ok: true, user_id: data.user.id });
    }

    if (!userId) return json({ ok: false, message: "Thiếu mã tài khoản" }, 400);
    const target = await getProfile(userId);
    if (!target) return json({ ok: false, message: "Không tìm thấy tài khoản" }, 404);

    if (action === "lock" || action === "unlock") {
      if (action === "lock" && userId === caller.id) return json({ ok: false, message: "Không thể tự khóa tài khoản của mình" }, 400);
      const { error } = await admin.auth.admin.updateUserById(userId, {
        ban_duration: action === "lock" ? "876000h" : "none",
      });
      if (error) return json({ ok: false, message: "Không cập nhật được trạng thái khóa" }, 500);
      return json({ ok: true });
    }

    if (action === "delete") {
      if (userId === caller.id) return json({ ok: false, message: "Không thể tự xóa tài khoản của mình" }, 400);
      if (target.role === "admin" && (await countAdmins(admin)) <= 1) {
        return json({ ok: false, message: "Không thể xóa quản trị cuối cùng" }, 400);
      }
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) return json({ ok: false, message: "Không xóa được tài khoản (có thể còn dữ liệu liên quan)" }, 500);
      await admin.from(PROFILE_TABLE).delete().eq(PROFILE_ID_COL, userId);
      return json({ ok: true });
    }

    if (action === "reset_password") {
      const pwErr = checkPassword(body.password, String(target.username ?? ""));
      if (pwErr) return json({ ok: false, message: pwErr }, 400);
      const { error } = await admin.auth.admin.updateUserById(userId, { password: String(body.password) });
      if (error) return json({ ok: false, message: "Không đặt lại được mật khẩu" }, 500);
      await admin.from(PROFILE_TABLE).update({ must_change_password: true }).eq(PROFILE_ID_COL, userId);
      return json({ ok: true });
    }

    if (action === "set_role") {
      const role = String(body.role ?? "");
      if (!isRole(role)) return json({ ok: false, message: "Vai trò không hợp lệ" }, 400);
      if (target.role === "admin" && role !== "admin" && (await countAdmins(admin)) <= 1) {
        return json({ ok: false, message: "Không thể bỏ vai trò quản trị cuối cùng" }, 400);
      }
      const { error } = await admin.from(PROFILE_TABLE).update({ role }).eq(PROFILE_ID_COL, userId);
      if (error) return json({ ok: false, message: "Không đổi được vai trò" }, 500);
      return json({ ok: true });
    }

    return json({ ok: false, message: "Thao tác không hợp lệ" }, 400);
  } catch (_e) {
    return json({ ok: false, message: "Lỗi hệ thống" }, 500);
  }
});
