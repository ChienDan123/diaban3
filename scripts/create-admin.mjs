// YÊU CẦU (NC): tạo tài khoản admin MỘT LẦN, mọi giá trị bí mật chỉ đọc từ biến môi trường NC-MARK:31
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const password = process.env.ADMIN_INITIAL_PASSWORD;
const USERNAME = 'admin';

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (!url || !serviceKey || !password) {
  fail('Thiếu biến môi trường: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_INITIAL_PASSWORD.');
}
if (password.length < 8 || password.toLowerCase() === USERNAME) {
  fail('Mật khẩu khởi tạo tối thiểu 8 ký tự và không được trùng tên đăng nhập.');
}

const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

const { data: existing, error: lookupError } = await db.from('profiles').select('id').ilike('username', USERNAME).maybeSingle();
if (lookupError) fail('Không đọc được bảng profiles. Đã chạy migration NC_001_upgrade.sql chưa?');
if (existing) {
  console.log('Tài khoản admin đã có, không tạo lại.');
  process.exit(0);
}

const created = await db.auth.admin.createUser({
  email: `tmp-${randomUUID()}@app.invalid`,
  password,
  email_confirm: true
});
if (created.error || !created.data.user) fail('Không tạo được người dùng xác thực.');

const id = created.data.user.id;
const email = `${id}@app.invalid`;

const fixed = await db.auth.admin.updateUserById(id, { email, email_confirm: true });
if (fixed.error) {
  await db.auth.admin.deleteUser(id);
  fail('Không gán được email nội bộ cho tài khoản.');
}

const saved = await db.from('profiles').upsert({
  id,
  email,
  full_name: 'Quản trị viên',
  username: USERNAME,
  role: 'member',
  is_admin: true,
  active: true,
  disabled: false,
  must_change_password: true
}, { onConflict: 'id' });
if (saved.error) {
  await db.auth.admin.deleteUser(id);
  fail('Không ghi được hồ sơ admin.');
}

console.log('Đã tạo tài khoản admin. Lần đăng nhập đầu sẽ bắt buộc đổi mật khẩu.');
