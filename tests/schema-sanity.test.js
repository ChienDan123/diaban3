// YÊU CẦU (KPI): test đọc supabase/schema.sql, xác nhận đủ bảng/cột/RLS/trigger/function KPI-MARK:23
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const schemaPath = resolve(root, 'supabase/schema.sql');

// YÊU CẦU (KPI): kiểm cả schema và bản siết quyền KPI-MARK:25
const sql = () => {
  assert.ok(existsSync(schemaPath), 'Không thấy supabase/schema.sql');
  return readFileSync(schemaPath, 'utf8') + '\n' + readFileSync(resolve(root, 'supabase/security.sql'), 'utf8');
};

test('schema.sql có đủ 8 bảng theo yêu cầu', () => {
  const s = sql();
  for (const t of [
    'profiles', 'invites', 'catalog_items', 'member_catalog',
    'tasks', 'task_events', 'period_scores', 'group_settings'
  ]) {
    assert.match(s, new RegExp(`create table if not exists public\\.${t}\\b`, 'i'), 'Thiếu bảng ' + t);
  }
});

test('bảng tasks có đủ cột theo yêu cầu', () => {
  const s = sql();
  for (const c of [
    'catalog_item_id', 'title', 'product_label', 'base_points', 'planned_qty',
    'done_qty', 'on_time_qty', 'late_qty', 'assignee_id', 'assigned_by',
    'created_by', 'period_month', 'due_date', 'status', 'quality_level',
    'rework_count', 'reminder_count', 'note', 'source', 'template_id',
    'deleted_at', 'created_at', 'completed_at'
  ]) {
    assert.match(s, new RegExp(`\\b${c}\\b`), 'tasks thiếu cột ' + c);
  }
});

test('RLS bật cho mọi bảng', () => {
  const s = sql();
  for (const t of ['profiles', 'invites', 'catalog_items', 'member_catalog', 'tasks', 'task_events', 'period_scores', 'group_settings']) {
    assert.match(s, new RegExp(`alter table public\\.${t}\\s+enable row level security`, 'i'), 'Thiếu enable RLS cho ' + t);
  }
});

test('có trigger người đăng nhập đầu tiên thành manager', () => {
  const s = sql();
  assert.match(s, /create or replace function public\.handle_new_user\(\)/i);
  assert.match(s, /if v_count = 0 then[\s\S]*?'manager'/i);
  assert.match(s, /create trigger on_auth_user_created/i);
});

test('có trigger tạo hồ sơ khi email nằm trong invites', () => {
  const s = sql();
  assert.match(s, /from public\.invites where email = v_email/i);
  assert.match(s, /v_inv\.role/);
});

test('có hàm sinh đầu việc lặp', () => {
  const s = sql();
  assert.match(s, /create or replace function public\.generate_recurring_tasks/i);
  assert.match(s, /'daily'[\s\S]*?'weekly'[\s\S]*?monthly/i);
});

test('bật Realtime cho bảng tasks', () => {
  const s = sql();
  assert.match(s, /alter publication supabase_realtime add table public\.tasks/i);
});

test('có policy cho member chỉ đọc/ghi dữ liệu của chính mình', () => {
  const s = sql();
  assert.match(s, /assignee_id = auth\.uid\(\)/i);
  assert.match(s, /actor_id = auth\.uid\(\)/i);
  assert.match(s, /member_id = auth\.uid\(\)/i);
  assert.match(s, /public\.is_manager\(\)/);
});

test('seed.sql không có dữ liệu định danh; email chỉ dùng tên miền vi-du.com', () => {
  const seedPath = resolve(root, 'supabase/seed.sql');
  assert.ok(existsSync(seedPath), 'Không thấy supabase/seed.sql');
  const seed = readFileSync(seedPath, 'utf8');
  assert.doesNotMatch(seed, /\d{12}/, 'seed.sql có chuỗi 12 chữ số liên tiếp');
  assert.doesNotMatch(seed, /\b0[35789]\d{8}\b/, 'seed.sql có số điện thoại');
  const emails = seed.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [];
  for (const em of emails) {
    assert.ok(
      em.toLowerCase().endsWith('@vi-du.com'),
      `seed.sql dùng email ngoài vi-du.com: ${em}`
    );
  }
});
