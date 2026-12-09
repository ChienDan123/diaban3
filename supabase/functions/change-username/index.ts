// YÊU CẦU (KPI2): đổi tên đăng nhập (cập nhật email giả của Auth và profiles.username). KPI2-MARK:22
import { adminClient, corsHeaders, getCaller, json, normalizeUsername, readBody, usernameToEmail } from "../_shared/common.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ ok: false, error: "Phương thức không hợp lệ." }, 405);

  const body = await readBody(req);
  if (body.ping === true) return json({ ok: true, ping: true, function: "change-username" });

  const admin = adminClient();
  const caller = await getCaller(req, admin);
  if (!caller) return json({ ok: false, error: "Chưa đăng nhập." }, 401);

  const uname = normalizeUsername(body.new_username);
  if (!uname) return json({ ok: false, error: "Tên đăng nhập gồm 3-30 ký tự: chữ không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang." }, 400);

  const { data: me } = await admin.from("profiles").select("username").eq("id", caller.id).maybeSingle();
  if (!me) return json({ ok: false, error: "Không tìm thấy hồ sơ." }, 404);
  if (me.username === uname) return json({ ok: true, username: uname });

  const { data: dup } = await admin.from("profiles").select("id").eq("username", uname).neq("id", caller.id).maybeSingle();
  if (dup) return json({ ok: false, error: "Tên đăng nhập đã được dùng." }, 409);

  const { error: aErr } = await admin.auth.admin.updateUserById(caller.id, { email: usernameToEmail(uname), email_confirm: true });
  if (aErr) return json({ ok: false, error: "Không đổi được tên đăng nhập." }, 500);

  const { error: pErr } = await admin.from("profiles").update({ username: uname }).eq("id", caller.id);
  if (pErr) {
    if (me.username) {
      await admin.auth.admin.updateUserById(caller.id, { email: usernameToEmail(me.username), email_confirm: true });
    }
    return json({ ok: false, error: "Tên đăng nhập đã được dùng hoặc không ghi được." }, 409);
  }

  return json({ ok: true, username: uname });
});
