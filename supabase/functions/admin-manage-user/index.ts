// YÊU CẦU (KPI2): admin tạo/khóa/xóa tài khoản, đặt lại mật khẩu, đổi vai trò. KPI2-MARK:23
import {
  getCaller, json, normalizeUsername, preflight, readBody, ROLES, serviceClient, usernameToEmail, validatePassword
} from '../_shared/common.ts';

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== 'POST') return json({ error: 'Phương thức không hợp lệ' }, 405);

  try {
    const body = await readBody(req);
    if (body.ping === true) return json({ ok: true, name: 'admin-manage-user' });

    const service = serviceClient();
    const caller = await getCaller(req, service);
    if (!caller) return json({ error: 'Chưa đăng nhập hoặc tài khoản bị khóa' }, 401);
    if (caller.role !== 'admin') return json({ error: 'Chỉ quản trị mới được thực hiện' }, 403);

    const action = String(body.action || '');
    const userId = typeof body.user_id === 'string' ? body.user_id : '';

    if (action === 'create') {
      const username = normalizeUsername(body.username);
      const email = usernameToEmail(body.username);
      const role = String(body.role || 'member');
      if (!username || !email) return json({ error: 'Tên đăng nhập không hợp lệ' }, 400);
      if (!ROLES.includes(role)) return json({ error: 'Vai trò không hợp lệ' }, 400);
      const pwErr = validatePassword(body.password, username);
      if (pwErr) return json({ error: pwErr }, 400);
      const { data: taken } = await service.from('profiles').select('id').eq('username', username).maybeSingle();
      if (taken) return json({ error: 'Tên đăng nhập đã có người dùng' }, 409);

      const created = await service.auth.admin.createUser({
        email,
        password: String(body.password),
        email_confirm: true,
        user_metadata: { username }
      });
      if (created.error || !created.data.user) return json({ error: 'Không tạo được tài khoản' }, 400);
      const newId = created.data.user.id;
      const { error: pErr } = await service
        .from('profiles')
        .upsert({ id: newId, username, role, must_change_password: true }, { onConflict: 'id' });
      if (pErr) {
        await service.auth.admin.deleteUser(newId);
        return json({ error: 'Không ghi được hồ sơ người dùng' }, 500);
      }
      return json({ ok: true, user_id: newId });
    }

    if (!userId) return json({ error: 'Thiếu mã người dùng' }, 400);
    const { data: target } = await service.from('profiles').select('id, username').eq('id', userId).maybeSingle();
    if (!target) return json({ error: 'Không tìm thấy người dùng' }, 404);

    if (action === 'reset_password') {
      const pwErr = validatePassword(body.password, String(target.username || ''));
      if (pwErr) return json({ error: pwErr }, 400);
      const upd = await service.auth.admin.updateUserById(userId, { password: String(body.password) });
      if (upd.error) return json({ error: 'Không đặt lại được mật khẩu' }, 400);
      await service.from('profiles').update({ must_change_password: true }).eq('id', userId);
      return json({ ok: true });
    }

    if (userId === caller.id) {
      return json({ error: 'Không thể khóa, xóa hoặc đổi vai trò của chính mình' }, 400);
    }

    if (action === 'set_role') {
      const role = String(body.role || '');
      if (!ROLES.includes(role)) return json({ error: 'Vai trò không hợp lệ' }, 400);
      const { error } = await service.from('profiles').update({ role }).eq('id', userId);
      if (error) return json({ error: 'Không đổi được vai trò' }, 500);
      return json({ ok: true });
    }

    if (action === 'lock') {
      const locked = body.locked !== false;
      const upd = await service.auth.admin.updateUserById(userId, { ban_duration: locked ? '876000h' : 'none' });
      if (upd.error) return json({ error: 'Không đổi được trạng thái khóa' }, 500);
      await service.from('profiles').update({ is_locked: locked }).eq('id', userId);
      return json({ ok: true, locked });
    }

    if (action === 'delete') {
      const del = await service.auth.admin.deleteUser(userId);
      if (del.error) return json({ error: 'Không xóa được (người dùng còn dữ liệu liên quan, hãy khóa thay vì xóa)' }, 400);
      await service.from('profiles').delete().eq('id', userId);
      return json({ ok: true });
    }

    return json({ error: 'Thao tác không hợp lệ' }, 400);
  } catch {
    return json({ error: 'Có lỗi xử lý' }, 500);
  }
});
