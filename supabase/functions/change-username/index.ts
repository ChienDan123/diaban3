(file mới, không có đoạn cũ)

THAY BẰNG:

```ts
// YÊU CẦU (KPI2): đổi tên đăng nhập, cập nhật cả email giả của auth và profiles.username. KPI2-MARK:22
import { adminClient, fail, getCaller, json, serveFn } from "../_shared/common.ts";
import { usernameToEmail, validateUsername } from "../_shared/credentials.js";

serveFn("change-username", async (body, req) => {
  const admin = adminClient();
  const me = await getCaller(req, admin);
  if (!me) return fail("Chưa đăng nhập", 401);

  const v = validateUsername(body.username);
  if (!v.ok) return fail(v.error as string, 400);
  if (v.username === me.username) return json({ ok: true, username: v.username });

  const { data: dup } = await admin.from("profiles").select("id").eq("username", v.username).neq("id", me.id).limit(1);
  if (dup && dup.length > 0) return fail("Tên đăng nhập đã được dùng", 409);

  const { data: cur } = await admin.auth.admin.getUserById(me.id);
  const prevEmail = cur?.user?.email;

  const up = await admin.auth.admin.updateUserById(me.id, {
    email: usernameToEmail(v.username)!,
    email_confirm: true,
    user_metadata: { username: v.username },
  });
  if (up.error) return fail("Không đổi được tên đăng nhập", 400);

  const pr = await admin.from("profiles").update({ username: v.username }).eq("id", me.id);
  if (pr.error) {
    if (prevEmail) await admin.auth.admin.updateUserById(me.id, { email: prevEmail, email_confirm: true });
    return fail("Tên đăng nhập đã được dùng hoặc không lưu được", 409);
  }
  return json({ ok: true, username: v.username });
});
