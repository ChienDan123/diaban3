// YÊU CẦU (KPI2): đổi tên đăng nhập (email giả của auth + profiles.username), kiểm tra trùng. KPI2-MARK:22
import {
  getCaller, json, normalizeUsername, preflight, readBody, serviceClient, usernameToEmail
} from '../_shared/common.ts';

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== 'POST') return json({ error: 'Phương thức không hợp lệ' }, 405);

  try {
    const body = await readBody(req);
    if (body.ping === true) return json({ ok: true, name: 'change-username' });

    const service = serviceClient();
    const caller = await getCaller(req, service);
    if (!caller) return json({ error: 'Chưa đăng nhập hoặc tài khoản bị khóa' }, 401);

    const username = normalizeUsername(body.username);
    const email = usernameToEmail(body.username);
    if (!username || !email) {
      return json({ error: 'Tên đăng nhập 3–30 ký tự, chỉ gồm chữ thường không dấu, số, dấu chấm, gạch dưới, gạch ngang' }, 400);
    }

    const { data: cur } = await service.from('profiles').select('username').eq('id', caller.id).maybeSingle();
    const oldUsername = cur?.username ? String(cur.username) : null;
    if (oldUsername === username) return json({ ok: true, username });

    const { data: taken } = await service
      .from('profiles').select('id').eq('username', username).neq('id', caller.id).maybeSingle();
    if (taken) return json({ error: 'Tên đăng nhập đã có người dùng' }, 409);

    const upd = await service.auth.admin.updateUserById(caller.id, {
      email,
      email_confirm: true,
      user_metadata: { username }
    });
    if (upd.error) return json({ error: 'Không đổi được tên đăng nhập (có thể đã trùng)' }, 409);

    const { error: pErr } = await service.from('profiles').update({ username }).eq('id', caller.id);
    if (pErr) {
      if (oldUsername) {
        await service.auth.admin.updateUserById(caller.id, {
          email: usernameToEmail(oldUsername) as string,
          user_metadata: { username: oldUsername }
        });
      }
      return json({ error: 'Không lưu được tên đăng nhập' }, 500);
    }
    return json({ ok: true, username });
  } catch {
    return json({ error: 'Có lỗi xử lý' }, 500);
  }
});
