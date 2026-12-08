// YÊU CẦU (NC): kiểm migration, Edge Function và không lộ khóa trong mã NC-MARK:19
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative, sep } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(join(root, p), 'utf8');
const sql = () => read('supabase/migrations/NC_001_upgrade.sql');

test('migration bật RLS cho mọi bảng mới và có đủ hàm', () => {
  const s = sql();
  for (const t of ['teams', 'plans', 'plan_items', 'progress_logs', 'login_attempts']) {
    assert.match(s, new RegExp(`alter table public\\.${t} enable row level security`), t);
    assert.match(s, new RegExp(`create table if not exists public\\.${t}\\b`), t);
  }
  for (const f of ['login_lookup', 'login_report_failure', 'system_check', 'can_manage_member', 'sync_task_from_logs']) {
    assert.match(s, new RegExp(`create or replace function public\\.${f}\\(`), f);
  }
  assert.match(s, /check \(role in \('manager', 'lead', 'deputy', 'member'\)\)/);
  assert.match(s, /\{3,32\}/);
  assert.match(s, /not public\.is_admin\(\)/);
  assert.match(s, /note !~ '\\d\{12\}'/);
});

test('anon bị thu hồi, chỉ hai hàm đăng nhập được mở cho anon', () => {
  const s = sql();
  assert.match(s, /revoke all on all tables in schema public from anon/);
  const grants = s.match(/grant [^;]+;/gi) || [];
  for (const g of grants.filter((x) => /\banon\b/.test(x))) {
    assert.match(g, /grant execute on function public\.login_(lookup|report_failure)\(text\) to anon;/);
  }
});

test('Edge Function kiểm phiên và quyền admin, không ghi log', () => {
  const src = read('supabase/functions/admin-user/index.ts');
  assert.match(src, /auth\.getUser\(\)/);
  assert.match(src, /caller\.is_admin/);
  for (const a of ['ping', 'create', 'set_disabled', 'delete', 'reset_password', 'rename', 'change_own_password']) {
    assert.ok(src.includes(`'${a}'`), a);
  }
  assert.doesNotMatch(src, /console\./);
});

test('create-admin.mjs đọc mật khẩu từ biến môi trường, không ghi cứng', () => {
  const src = read('scripts/create-admin.mjs');
  assert.match(src, /process\.env\.ADMIN_INITIAL_PASSWORD/);
  assert.doesNotMatch(src, /ADMIN_INITIAL_PASSWORD\s*=\s*['"`]/);
  assert.doesNotMatch(src, /console\.[a-z]+\([^)]*password/i);
});

test('khóa dịch vụ không xuất hiện ngoài scripts/ và supabase/functions/', () => {
  const skip = new Set(['node_modules', 'dist', 'dev-dist', '_sao_luu', '_file_cu', '.git']);
  const ext = /\.(js|jsx|mjs|ts|sql|md|yml|json|html)$/;
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (skip.has(name)) continue;
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (ext.test(name)) files.push(p);
    }
  };
  for (const d of ['src', 'scripts', 'supabase', '.github']) {
    if (existsSync(join(root, d))) walk(join(root, d));
  }
  for (const f of ['README.md', 'package.json', 'vite.config.js', 'index.html']) {
    if (existsSync(join(root, f))) files.push(join(root, f));
  }
  assert.ok(files.length > 5);
  for (const file of files) {
    const rel = relative(root, file).split(sep).join('/');
    const text = readFileSync(file, 'utf8');
    assert.doesNotMatch(text, /eyJ[A-Za-z0-9_-]{30,}\./, `${rel} chứa chuỗi giống khóa JWT`);
    if (!rel.startsWith('scripts/') && !rel.startsWith('supabase/functions/')) {
      assert.doesNotMatch(text, /service_role/i, `${rel} nhắc tới khóa dịch vụ`);
    }
  }
});
