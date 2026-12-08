// YÊU CẦU (KPI): kiểm quyền quản trị và tài khoản KPI-MARK:88
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { typeOf, typeFields, canManage, canSee, isTeamMember, mergeAccounts } from '../src/lib/roles.js';
import { saveAccount, lockAccount, listInvites, listProfiles } from '../src/lib/data.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('quyền theo loại tài khoản', () => {
  for (const type of ['member', 'manager', 'admin', 'admin_manager']) assert.equal(typeOf(typeFields(type)), type);
  assert.equal(canManage(typeFields('admin')), true);
  assert.equal(canManage(typeFields('member')), false);
  assert.equal(canSee({ adminOnly: true }, typeFields('manager')), false);
  assert.equal(canSee({ adminOnly: true }, typeFields('admin')), true);
  assert.equal(isTeamMember(typeFields('admin')), false);
  assert.equal(isTeamMember(typeFields('admin_manager')), true);
  const list = mergeAccounts([{ email: 'a@vi-du.com', active: false }], [{ email: 'b@vi-du.com', role: 'manager' }]);
  assert.deepEqual(list.map((a) => a.status), ['locked', 'waiting']);
});

test('tạo, khoá tài khoản và giữ quản trị viên cuối', async () => {
  const first = 'quan.ly@vi-du.com';
  await assert.rejects(lockAccount(first));
  await assert.rejects(saveAccount({ email: first, type: 'member' }, 'u-manager'));
  await saveAccount({ email: 'moi@vi-du.com', full_name: 'Người Thử', type: 'manager' }, 'u-manager');
  assert.equal((await listInvites()).find((i) => i.email === 'moi@vi-du.com').role, 'manager');
  await saveAccount({ email: 'thanh.vien1@vi-du.com', type: 'admin' }, 'u-manager');
  await lockAccount(first);
  assert.equal((await listProfiles()).find((p) => p.email === first).active, false);
});

test('cơ sở dữ liệu và giao diện đã nối', () => {
  const sql = read('supabase/admin.sql');
  assert.match(sql, /create policy invites_admin/);
  assert.match(sql, /not public\.is_admin\(\)/);
  assert.match(sql, /drop policy if exists profiles_manager_all/);
  assert.match(read('src/main.jsx'), /path="tai-khoan"/);
  assert.match(read('src/components/Layout.jsx'), /canSee\(i, profile\)/);
  assert.match(read('src/context/AuthContext.jsx'), /isAdmin:/);
  assert.doesNotMatch(read('src/pages/Nhom.jsx'), /inviteEmail|setMemberRole/);
});
