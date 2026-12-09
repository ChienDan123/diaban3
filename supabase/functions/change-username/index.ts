// YÊU CẦU (KPI2): đổi tên đăng nhập, cập nhật email giả của auth và profiles.username, kiểm tra trùng. KPI2-MARK:22
import {
  corsHeaders,
  json,
  readBody,
  makeAdminClient,
  getCaller,
  normalizeUsername,
  toFakeEmail,
  PROFILE_TABLE,
  PROFILE_ID_COL,
} from "../_shared/common.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ ok: false, message: "Phương thức không hợp lệ" }, 405);

  const body = await readBody(req);
  if (body.ping === true) return json({ ok: true, fn: "change-username" });

  try {
    const admin = makeAdminClient();
    const caller = await getCaller(req, admin);
    if (!caller) return json({ ok: false, message: "Chưa đăng nhập" }, 401);

    const newName = normalizeUsername(body.new_username);
    if (!newName) {
      return json({ ok: false, message: "Tên đăng nhập 3–30 ký tự, chỉ gồm chữ thường không dấu, số, dấu chấm, gạch dưới, gạch ngang" }, 400);
    }
    if (newName === "admin" && caller.role !== "admin") {
      return json({ ok: false, message: "Tên đăng nhập này đã được dùng" }, 409);
    }

    const { data: dup } = await admin
      .from(PROFILE_TABLE)
      .select(PROFILE_ID_COL)
      .eq("username", newName)
      .neq(PROFILE_ID_COL, caller.id)
      .maybeSingle();
    if (dup) return json({ ok: false, message: "Tên đăng nhập này đã được dùng" }, 409);

    const { data: cur } = await admin.auth.admin.getUserById(caller.id);
    const oldEmail = cur?.user?.email ?? null;

    const { error: aErr } = await admin.auth.admin.updateUserById(caller.id, {
      email: toFakeEmail(newName),
      email_confirm: true,
      user_metadata: { username: newName },
    });
    if (aErr) return json({ ok: false, message: "Không đổi được tên đăng nhập (có thể đã được dùng)" }, 409);

    const { error: pErr } = await admin
      .from(PROFILE_TABLE)
      .update({ username: newName })
      .eq(PROFILE_ID_COL, caller.id);
    if (pErr) {
      if (oldEmail) await admin.auth.admin.updateUserById(caller.id, { email: oldEmail, email_confirm: true });
      return json({ ok: false, message: "Không cập nhật được hồ sơ, đã hoàn tác" }, 500);
    }

    return json({ ok: true, username: newName });
  } catch (_e) {
    return json({ ok: false, message: "Lỗi hệ thống" }, 500);
  }
});
