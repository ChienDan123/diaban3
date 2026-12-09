// YÊU CẦU (KPI2): đổi tên đăng nhập: chỉ đổi profiles.username theo thiết kế đã xác nhận (email đăng nhập là mã tài khoản, không đổi). KPI2-MARK:22
import { adminClient, corsHeaders, getCaller, json, normalizeUsername, readBody } from "../_shared/common.ts";

function fail(message: string, status: number): Response {
  return json({ ok: false, error: message, message: message }, status);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return fail("Phương thức không hợp lệ.", 405);

  const body = await readBody(req);
  if (body.ping === true) return json({ ok: true, ping: true, function: "change-username" });

  const admin = adminClient();
  const caller = await getCaller(req, admin);
  if (!caller) return fail("Chưa đăng nhập.", 401);

  const newName = normalizeUsername(body.new_username);
  if (!newName) return fail("Tên đăng nhập gồm 3-30 ký tự: chữ không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang.", 400);

  const { data: me } = await admin.from("profiles").select("username").eq("id", caller.id).maybeSingle();
  if (!me) return fail("Không tìm thấy hồ sơ.", 404);
  if (me.username === newName) return json({ ok: true, username: newName });

  const { data: dup } = await admin.from("profiles").select("id").eq("username", newName).neq("id", caller.id).maybeSingle();
  if (dup) return fail("Tên đăng nhập đã được dùng.", 409);

  const { error } = await admin.from("profiles").update({ username: newName }).eq("id", caller.id);
  if (error) {
    if (error.code === "23505") return fail("Tên đăng nhập đã được dùng.", 409);
    return fail("Không đổi được tên đăng nhập.", 500);
  }

  return json({ ok: true, username: newName });
});
