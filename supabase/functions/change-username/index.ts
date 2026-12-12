// YÊU CẦU (KPI2): đổi tên đăng nhập chỉ ghi profiles.username, không đổi email đăng nhập. KPI2-MARK:22
import { adminClient, getCaller, json, normalizeUsername, serveFn } from "../_shared/common.ts";

// YÊU CẦU (KPI2): đổi tên đăng nhập chỉ ghi profiles.username; email đăng nhập là mã tài khoản nên không đổi. KPI2-MARK:22
// ping: serveFn (common.ts) trả { ok: true, ping } trước khi vào hàm này.
const bad = (message: string, status = 400) => json({ ok: false, error: message, message: message }, status);

serveFn("change-username", async (body, req) => {
  const admin = adminClient();
  const me = await getCaller(req, admin);
  if (!me) return bad("Chưa đăng nhập", 401);

  // Giao diện gửi `new_username`; vẫn nhận `username` cho tương thích.
  const newName = normalizeUsername(body.new_username ?? body.username);
  if (!newName) return bad("Tên đăng nhập gồm 3–30 ký tự: chữ thường không dấu, số, dấu chấm hoặc gạch dưới");
  if (newName === me.username) return json({ ok: true, username: newName });

  const { data: dup } = await admin.from("profiles").select("id").eq("username", newName).neq("id", me.id).limit(1);
  if (dup && dup.length > 0) return bad("Tên đăng nhập đã được dùng", 409);

  const { error } = await admin.from("profiles").update({ username: newName }).eq("id", me.id);
  if (error) {
    // 23505: vi phạm ràng buộc unique của profiles.username (hai người đổi cùng lúc)
    if (error.code === "23505") return bad("Tên đăng nhập đã được dùng", 409);
    return bad("Không đổi được tên đăng nhập", 500);
  }
  return json({ ok: true, username: newName });
});
