// @ts-nocheck
// YÊU CẦU (NC): Edge Function quản trị tài khoản, chỉ nhận lời gọi đã đăng nhập NC-MARK:30
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const ROLES = ['member', 'lead', 'deputy', 'manager'];
// YÊU CẦU (KPI2): tên đăng nhập chuẩn hóa chữ thường, không dấu, 3–30 ký tự. KPI2-MARK:25
const USERNAME_RE = /^[a-z0-9._]{3,30}$/;
const USERNAME_MESSAGE = 'Tên đăng nhập 3–30 ký tự: chữ thường không dấu, số, dấu chấm hoặc gạch dưới.';
const normalizeUsername = (raw) =>
  String(raw == null ? '' : raw).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_OPTS = { auth: { persistSession: false, autoRefreshToken: false } };
const isDuplicate = (err) => Boolean(err) && err.code === '23505';

function passwordProblem(pw, username) {
  if (typeof pw !== 'string' || pw.length < 8) return 'Mật khẩu tối thiểu 8 ký tự.';
  if (!/[A-Z]/.test(pw) || !/[a-z]/.test(pw) || !/[0-9]/.test(pw) || !/[^A-Za-z0-9]/.test(pw)) {
    return 'Mật khẩu cần có chữ hoa, chữ thường, số và ký tự đặc biệt.';
  }
  if (username && pw.toLowerCase() === String(username).toLowerCase()) return 'Mật khẩu không được trùng tên đăng nhập.';
  const initial = Deno.env.get('ADMIN_INITIAL_PASSWORD');
  if (initial && pw === initial) return 'Mật khẩu không được trùng mật khẩu khởi tạo.';
  return '';
}

function randomPassword() {
  const sets = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnopqrstuvwxyz', '23456789', '!@#$%^&*'];
  const all = sets.join('');
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const chars = sets.map((s, i) => s[bytes[i] % s.length]);
  for (let i = 4; i < 14; i++) chars.push(all[bytes[i] % all.length]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = bytes[16 + (i % 16)] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

async function otherAdmins(db, id) {
  const { count } = await db.from('profiles').select('id', { count: 'exact', head: true })
    .eq('is_admin', true).eq('active', true).eq('disabled', false).neq('id', id);
  return count || 0;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Phương thức không hợp lệ.' }, 405);

  const url = Deno.env.get('SUPABASE_URL');
  const anon = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anon || !serviceKey) return json({ error: 'Máy chủ chưa được cấu hình đủ.' }, 500);

  const header = req.headers.get('Authorization') || '';
  if (!header.startsWith('Bearer ')) return json({ error: 'Chưa đăng nhập.' }, 401);

  try {
    const userClient = createClient(url, anon, { ...NO_OPTS, global: { headers: { Authorization: header } } });
    const { data: who } = await userClient.auth.getUser();
    const user = who && who.user;
    if (!user) return json({ error: 'Chưa đăng nhập.' }, 401);

    const db = createClient(url, serviceKey, NO_OPTS);
    const { data: caller } = await db.from('profiles')
      .select('id,is_admin,active,disabled').eq('id', user.id).maybeSingle();
    if (!caller || !caller.active || caller.disabled) return json({ error: 'Tài khoản không được phép.' }, 403);

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || '');

    if (action === 'ping') return json({ ok: true, admin: Boolean(caller.is_admin) });

    if (action === 'change_own_password') {
      const password = body.new_password;
      const { data: mine } = await db.from('profiles').select('username').eq('id', user.id).maybeSingle();
      const problem = passwordProblem(password, mine && mine.username);
      if (problem) return json({ error: problem }, 400);
      const probe = createClient(url, anon, NO_OPTS);
      const same = await probe.auth.signInWithPassword({ email: user.email, password });
      if (!same.error) return json({ error: 'Mật khẩu mới phải khác mật khẩu hiện tại.' }, 400);
      const upd = await db.auth.admin.updateUserById(user.id, { password });
      if (upd.error) return json({ error: 'Không đổi được mật khẩu.' }, 500);
      await db.from('profiles').update({ must_change_password: false }).eq('id', user.id);
      return json({ ok: true });
    }

    // YÊU CẦU (KPI2): mọi tài khoản tự đổi tên đăng nhập của chính mình KPI2-MARK:21
    if (action === 'change_own_username') {
      // YÊU CẦU (KPI2): chuẩn hóa trước khi kiểm và lưu. KPI2-MARK:25
      const username = normalizeUsername(body.username);
      if (!USERNAME_RE.test(username)) return json({ error: USERNAME_MESSAGE }, 400);
      const upd = await db.from('profiles').update({ username }).eq('id', user.id);
      if (isDuplicate(upd.error)) return json({ error: 'Tên đăng nhập đã tồn tại.' }, 409);
      if (upd.error) return json({ error: 'Không đổi được tên đăng nhập.' }, 500);
      return json({ ok: true });
    }

    if (!caller.is_admin) return json({ error: 'Chỉ quản trị viên được thực hiện.' }, 403);

    const id = String(body.id || '');
    const teamId = body.team_id ? String(body.team_id) : null;
    if (teamId && !UUID_RE.test(teamId)) return json({ error: 'Mã tổ không hợp lệ.' }, 400);

    if (action === 'create') {
      // YÊU CẦU (KPI2): chuẩn hóa trước khi kiểm và lưu. KPI2-MARK:25
      const username = normalizeUsername(body.username);
      const role = String(body.role || 'member');
      if (!USERNAME_RE.test(username)) return json({ error: USERNAME_MESSAGE }, 400);
      if (!ROLES.includes(role)) return json({ error: 'Vai trò không hợp lệ.' }, 400);
      const generated = !body.password;
      const password = generated ? randomPassword() : String(body.password);
      const problem = passwordProblem(password, username);
      if (problem) return json({ error: problem }, 400);

      const created = await db.auth.admin.createUser({
        email: `tmp-${crypto.randomUUID()}@app.invalid`, password, email_confirm: true
      });
      if (created.error || !created.data.user) return json({ error: 'Không tạo được tài khoản.' }, 500);
      const newId = created.data.user.id;
      const email = `${newId}@app.invalid`;
      const fix = await db.auth.admin.updateUserById(newId, { email, email_confirm: true });
      const saved = fix.error ? { error: fix.error } : await db.from('profiles').upsert({
        id: newId, email, username, role, team_id: teamId,
        full_name: String(body.full_name || '').trim() || username,
        is_admin: Boolean(body.is_admin), active: true, disabled: false, must_change_password: true
      }, { onConflict: 'id' });
      if (fix.error || saved.error) {
        await db.auth.admin.deleteUser(newId);
        if (isDuplicate(saved.error)) return json({ error: 'Tên đăng nhập đã tồn tại.' }, 409);
        return json({ error: 'Không tạo được tài khoản.' }, 500);
      }
      return json({ ok: true, id: newId, temp_password: generated ? password : undefined });
    }

    if (!UUID_RE.test(id)) return json({ error: 'Mã tài khoản không hợp lệ.' }, 400);
    const { data: target } = await db.from('profiles').select('id,is_admin,username').eq('id', id).maybeSingle();
    if (!target) return json({ error: 'Không tìm thấy tài khoản.' }, 404);

    if (action === 'set_disabled') {
      const disabled = Boolean(body.disabled);
      if (disabled && id === caller.id) return json({ error: 'Không tự khóa chính mình.' }, 400);
      if (disabled && target.is_admin && (await otherAdmins(db, id)) === 0) {
        return json({ error: 'Phải còn ít nhất một quản trị viên.' }, 400);
      }
      const upd = await db.from('profiles').update({ disabled }).eq('id', id);
      if (upd.error) return json({ error: 'Không cập nhật được.' }, 500);
      await db.auth.admin.updateUserById(id, { ban_duration: disabled ? '876000h' : 'none' });
      return json({ ok: true });
    }

    if (action === 'delete') {
      if (id === caller.id) return json({ error: 'Không tự xóa chính mình.' }, 400);
      if (target.is_admin && (await otherAdmins(db, id)) === 0) {
        return json({ error: 'Phải còn ít nhất một quản trị viên.' }, 400);
      }
      const del = await db.auth.admin.deleteUser(id);
      if (del.error) return json({ error: 'Không xóa được.' }, 500);
      return json({ ok: true });
    }

    if (action === 'reset_password') {
      const password = randomPassword();
      const upd = await db.auth.admin.updateUserById(id, { password });
      if (upd.error) return json({ error: 'Không đặt lại được mật khẩu.' }, 500);
      await db.from('profiles').update({ must_change_password: true }).eq('id', id);
      return json({ ok: true, temp_password: password });
    }

    if (action === 'rename') {
      // YÊU CẦU (KPI2): chuẩn hóa trước khi kiểm và lưu. KPI2-MARK:25
      const username = normalizeUsername(body.username);
      if (!USERNAME_RE.test(username)) return json({ error: USERNAME_MESSAGE }, 400);
      const upd = await db.from('profiles').update({ username }).eq('id', id);
      if (isDuplicate(upd.error)) return json({ error: 'Tên đăng nhập đã tồn tại.' }, 409);
      if (upd.error) return json({ error: 'Không đổi được tên đăng nhập.' }, 500);
      return json({ ok: true });
    }

    if (action === 'update_profile') {
      const patch = {};
      if (body.full_name !== undefined) patch.full_name = String(body.full_name).trim();
      if (body.role !== undefined) {
        if (!ROLES.includes(String(body.role))) return json({ error: 'Vai trò không hợp lệ.' }, 400);
        patch.role = String(body.role);
      }
      if (body.team_id !== undefined) patch.team_id = teamId;
      if (body.is_admin !== undefined) {
        patch.is_admin = Boolean(body.is_admin);
        if (!patch.is_admin && target.is_admin && (await otherAdmins(db, id)) === 0) {
          return json({ error: 'Phải còn ít nhất một quản trị viên.' }, 400);
        }
      }
      const upd = await db.from('profiles').update(patch).eq('id', id);
      if (upd.error) return json({ error: 'Không cập nhật được.' }, 500);
      return json({ ok: true });
    }

    return json({ error: 'Hành động không hợp lệ.' }, 400);
  } catch (e) {
    return json({ error: 'Có lỗi ở máy chủ.' }, 500);
  }
});
