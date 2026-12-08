// YÊU CẦU (KPI2): tạo admin đúng một lần, mật khẩu đọc từ Secret ADMIN_BOOTSTRAP_PASSWORD. KPI2-MARK:21
import { json, preflight, readBody, serviceClient, usernameToEmail, type Svc } from '../_shared/common.ts';

async function findUserIdByEmail(service: Svc, email: string): Promise<string | null> {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await service.auth.admin.listUsers({ page, perPage: 200 });
    if (error || !data) return null;
    const hit = data.users.find((u) => (u.email || '').toLowerCase() === email);
    if (hit) return hit.id;
    if (data.users.length < 200) return null;
  }
  return null;
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== 'POST') return json({ error: 'Phương thức không hợp lệ' }, 405);

  try {
    const body = await readBody(req);
    const service = serviceClient();
    const { count, error: cErr } = await service
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'admin');
    const adminExists = cErr ? null : (count ?? 0) > 0;
    const secret = Deno.env.get('ADMIN_BOOTSTRAP_PASSWORD') ?? '';

    if (body.ping === true) {
      return json({ ok: true, name: 'bootstrap-admin', admin_exists: adminExists, secret_set: secret.length > 0 });
    }
    if (cErr) return json({ error: 'Chưa chạy migration hoặc không đọc được bảng profiles' }, 500);
    if (adminExists) return json({ error: 'Đã có tài khoản admin, hàm này chỉ chạy một lần' }, 409);
    if (!secret) return json({ error: 'Chưa đặt Secret ADMIN_BOOTSTRAP_PASSWORD' }, 500);
    if (secret.length < 6) return json({ error: 'Secret ADMIN_BOOTSTRAP_PASSWORD quá ngắn' }, 500);

    const email = usernameToEmail('admin') as string;
    let userId: string | null = null;
    const created = await service.auth.admin.createUser({
      email,
      password: secret,
      email_confirm: true,
      user_metadata: { username: 'admin' }
    });
    if (created.error) {
      // Có thể còn tài khoản auth dở dang từ lần chạy trước: dùng lại và đặt lại mật khẩu.
      userId = await findUserIdByEmail(service, email);
      if (!userId) return json({ error: 'Không tạo được tài khoản admin' }, 500);
      const upd = await service.auth.admin.updateUserById(userId, { password: secret, email_confirm: true });
      if (upd.error) return json({ error: 'Không đặt được mật khẩu khởi tạo' }, 500);
    } else {
      userId = created.data.user.id;
    }

    const { error: pErr } = await service
      .from('profiles')
      .upsert({ id: userId, username: 'admin', role: 'admin', must_change_password: true }, { onConflict: 'id' });
    if (pErr) return json({ error: 'Không ghi được hồ sơ admin' }, 500);

    return json({ ok: true, message: 'Đã tạo admin. Hãy đăng nhập và đổi mật khẩu ngay.' });
  } catch {
    return json({ error: 'Có lỗi xử lý' }, 500);
  }
});
