// YÊU CẦU (NC): kiểm quyền dùng chung, giao diện và SQL không lệch nhau; file khung cũ không còn nơi dùng NC-MARK:14
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative, resolve } from 'node:path';
import { findBlockers, OLD_FILES } from '../scripts/clean-old.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(join(root, p), 'utf8');

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules') continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.jsx?$/.test(name)) out.push(path);
  }
  return out;
}

function jsRoles() {
  const m = read('src/lib/roles.js').match(/const MANAGER_ROLES = \[([^\]]*)\]/);
  assert.ok(m, 'thiếu MANAGER_ROLES trong roles.js');
  return [...m[1].matchAll(/'([a-z]+)'/g)].map((x) => x[1]).sort();
}

function sqlRoles(file, fn) {
  const sql = read(file);
  const start = sql.lastIndexOf(`create or replace function public.${fn}(`);
  assert.ok(start >= 0, `${file}: thiếu hàm ${fn}`);
  const end = sql.indexOf('$$;', sql.indexOf('$$', start) + 2);
  const m = sql.slice(start, end).match(/role in \(([^)]*)\)/);
  assert.ok(m, `${fn} thiếu điều kiện role in (...)`);
  return [...m[1].matchAll(/'([a-z]+)'/g)].map((x) => x[1]).sort();
}

test('vai trò quản lý: giao diện và SQL dùng cùng một danh sách', () => {
  const want = jsRoles();
  assert.deepEqual(want, ['deputy', 'lead', 'manager']);
  assert.deepEqual(sqlRoles('supabase/migrations/NC_001_upgrade.sql', 'is_manager'), want);
  assert.deepEqual(sqlRoles('supabase/migrations/NC_002_must_change.sql', 'is_manager'), want);
  assert.deepEqual(sqlRoles('supabase/migrations/NC_002_must_change.sql', 'can_manage_member'), want);
});

test('không có nơi nào ngoài roles.js tự so sánh vai trò quản lý', () => {
  const old = new Set(OLD_FILES.map((f) => resolve(root, f)));
  const allowed = resolve(root, 'src/lib/roles.js');
  const bad = [];
  for (const file of walk(join(root, 'src'))) {
    if (old.has(file) || file === allowed) continue;
    if (/role\s*[!=]==?\s*['"](manager|lead|deputy)['"]/.test(readFileSync(file, 'utf8'))) {
      bad.push(relative(root, file));
    }
  }
  assert.deepEqual(bad, []);
});

test('file khung cũ không còn nơi nào dùng, an toàn để chuyển bằng clean-old.js', () => {
  assert.deepEqual(findBlockers(root), []);
});
