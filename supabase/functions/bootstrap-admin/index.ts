(trống, file mới)

THAY BẰNG:

```ts
// YÊU CẦU (KPI2): tạo admin đúng một lần, mật khẩu đọc từ Secret ADMIN_BOOTSTRAP_PASSWORD. KPI2-MARK:21
import { adminClient, json, preflight, readBody, usernameToEmail } from "../_shared/common.ts";

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  const body = await readBody(req);
  if (body.ping === true) return json({ ok: true, fn: "bootstrap-admin" });
  if (req.method !== "POST") return json({ ok: false, code: "method_not_allowed" }, 405);

  try {
    const pw = Deno.env.get("ADMIN_BOOTSTRAP_PASSWORD");
    if (!pw) return json({ ok: false, code: "missing_secret" }, 500);

    const admin = adminClient();
    const { count, error: cErr } = await admin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin");
    if (cErr) return json({ ok: false, code: "db_error" }, 500);
    if ((count ?? 0) > 0) return json({ ok: false, code: "already_bootstrapped" }, 409);

    const { data, error: uErr } = await admin.auth.admin.createUser({
      email: usernameToEmail("admin"),
      password: pw,
      email_confirm: true,
      user_metadata: { username: "admin" },
    });
    if (uErr || !data?.user) {
      const exists = /already|registered|exists/i.test(uErr?.message ?? "");
      return json({ ok: false, code: exists ? "user_exists" : "create_failed" }, exists ? 409 : 500);
    }

    const { error: pErr } = await admin
      .from("profiles")
      .upsert({ id: data.user.id, username: "admin", role: "admin", must_change_password: true }, { onConflict: "id" });
    if (pErr) {
      await admin.auth.admin.deleteUser(data.user.id);
      return json({ ok: false, code: "profile_failed" }, 500);
    }
    return json({ ok: true });
  } catch {
    return json({ ok: false, code: "server_error" }, 500);
  }
});
