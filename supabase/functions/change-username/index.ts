(trống, file mới)

THAY BẰNG:

```ts
// YÊU CẦU (KPI2): đổi tên đăng nhập, cập nhật cả email giả của auth và profiles.username. KPI2-MARK:22
import { adminClient, getCaller, json, normalizeUsername, preflight, readBody, usernameToEmail } from "../_shared/common.ts";

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  const body = await readBody(req);
  if (body.ping === true) return json({ ok: true, fn: "change-username" });
  if (req.method !== "POST") return json({ ok: false, code: "method_not_allowed" }, 405);

  try {
    const admin = adminClient();
    const caller = await getCaller(req, admin);
    if (!caller) return json({ ok: false, code: "unauthorized" }, 401);

    const next = normalizeUsername(body.username);
    if (!next) {
      return json({ ok: false, code: "invalid_username", message: "Tên đăng nhập gồm 3–30 ký tự: chữ không dấu, số, dấu chấm, gạch dưới, gạch ngang" }, 400);
    }

    const { data: me } = await admin.from("profiles").select("username").eq("id", caller.id).maybeSingle();
    const old = me?.username ? String(me.username) : null;
    if (old === next) return json({ ok: true, username: next });

    const { data: taken } = await admin.from("profiles").select("id").eq("username", next).neq("id", caller.id).maybeSingle();
    if (taken) return json({ ok: false, code: "taken", message: "Tên đăng nhập đã có người dùng" }, 409);

    const { error: eErr } = await admin.auth.admin.updateUserById(caller.id, {
      email: usernameToEmail(next),
      email_confirm: true,
    });
    if (eErr) return json({ ok: false, code: "update_failed" }, 500);

    const { error: pErr } = await admin.from("profiles").update({ username: next }).eq("id", caller.id);
    if (pErr) {
      if (old) await admin.auth.admin.updateUserById(caller.id, { email: usernameToEmail(old), email_confirm: true });
      return json({ ok: false, code: "profile_failed" }, 500);
    }
    return json({ ok: true, username: next });
  } catch {
    return json({ ok: false, code: "server_error" }, 500);
  }
});
