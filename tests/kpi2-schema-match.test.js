// YÊU CẦU (KPI2): Edge Function mới khớp bảng profiles thật (vai trò member/lead/deputy/manager, quyền quản trị là cờ is_admin, email app.invalid); đọc mã nguồn, không gọi mạng. KPI2-MARK:26
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8').replace(/\r\n/g, '\n');

const common = read('supabase', 'functions', '_shared', 'common.ts');
const boot = read('supabase', 'functions', 'bootstrap-admin', 'index.ts');
const chg = read('supabase', 'functions', 'change-username', 'index.ts');
const adm = read('supabase', 'functions', 'admin-manage-user', 'index.ts');
const old = read('supabase', 'functions', 'admin-user', 'index.ts');

let total = 0;
let failed = 0;
function t(name, fn) {
  total++;
  try {
    fn();
    console.log('  ok   ' + name);
  } catch (e) {
    failed++;
    console.log('  LỖI  ' + name + ': ' + e.message);
  }
}

function sliceFn(src, marker) {
  const start = src.indexOf(marker);
  if (start < 0) return '';
  const end = src.indexOf('\n}\n', start);
  return end > start ? src.slice(start, end + 3) : src.slice(start);
}

const rolesOf = (src, re) => {
  const m = re.exec(src);
  return m ? (m[1].match(/["']([a-z]+)["']/g) || []).map((s) => s.replace(/["']/g, '')).sort() : [];
};

t('ROLES khớp danh sách vai trò của admin-user', () => {
  const want = rolesOf(old, /const ROLES = \[([^\]]*)\]/);
  const got = rolesOf(common, /export const ROLES = \[([^\]]*)\]/);
  assert.deepEqual(want, ['deputy', 'lead', 'manager', 'member']);
  assert.deepEqual(got, want);
});

t('tên đăng nhập khớp quy tắc giao diện (chữ, số, dấu chấm, gạch dưới)', () => {
  assert.ok(common.includes('/^[a-z0-9._]{3,30}$/'));
  assert.ok(!common.includes('/^[a-z0-9._-]{3,30}$/'));
});

t('getCaller đọc is_admin, active, disabled', () => {
  const fn = sliceFn(common, 'export async function getCaller');
  assert.ok(fn.length > 0);
  for (const col of ['is_admin', 'active', 'disabled']) assert.ok(fn.includes(col), 'thiếu ' + col);
  assert.match(fn, /isAdmin/);
});

t('countAdmins đếm theo is_admin, không theo role admin', () => {
  const fn = sliceFn(common, 'export async function countAdmins');
  assert.ok(fn.length > 0);
  assert.ok(fn.includes('"is_admin"'));
  assert.ok(!/"role",\s*"admin"/.test(fn));
  assert.match(fn, /throw new Error/);
});

t('admin-manage-user kiểm quyền bằng isAdmin và dùng cột thật', () => {
  assert.match(adm, /caller\.isAdmin/);
  assert.ok(!/caller\.role\s*!==\s*"admin"/.test(adm));
  assert.ok(!/role\s*===\s*"admin"/.test(adm));
  for (const col of ['is_admin', 'disabled', 'active']) assert.ok(adm.includes(col), 'thiếu ' + col);
  assert.ok(!adm.includes('toFakeEmail'));
  assert.ok(!adm.includes('deno-lint-ignore-file'));
  assert.ok(!/:\s*any\b/.test(adm));
});

t('bootstrap-admin ghi is_admin và email app.invalid, chạy đúng một lần', () => {
  assert.match(boot, /is_admin:\s*true/);
  assert.ok(boot.includes('makeAppEmail'));
  assert.ok(!/role:\s*"admin"/.test(boot));
  assert.ok(!boot.includes('toFakeEmail'));
  assert.ok(boot.includes('already_bootstrapped'));
  assert.ok(boot.includes('ADMIN_BOOTSTRAP_PASSWORD'));
  assert.ok(boot.includes('deleteUser'));
  assert.match(boot, /countAdmins\(admin,\s*false\)/);
});

t('change-username chỉ đổi profiles.username, không đổi email đăng nhập', () => {
  assert.match(chg, /\.update\(\{ username/);
  assert.ok(!chg.includes('updateUserById'));
  assert.ok(!chg.includes('toFakeEmail'));
  assert.ok(chg.includes('23505'));
});

t('dòng 1 của các file Edge Function là chú thích KPI2', () => {
  for (const src of [common, boot, chg, adm]) {
    assert.match(src.split('\n')[0], /^\/\/ YÊU CẦU \(KPI2\):.*KPI2-MARK:\d+/);
  }
});

if (failed > 0) {
  console.log(`FAIL kpi2-schema-match.test.js (${total - failed}/${total})`);
  process.exit(1);
}
console.log(`PASS kpi2-schema-match.test.js (${total}/${total})`);
