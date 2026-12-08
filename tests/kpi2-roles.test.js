// YÊU CẦU (KPI2): Tổ trưởng và Tổ phó được tính như người quản lý ở phần chấm điểm, một nơi quyết định quyền KPI2-MARK:36
import test from 'node:test';
import assert from 'node:assert/strict';
import { isManagerRole } from '../src/lib/roles.js';
import { computeTeam } from '../src/lib/scoring.js';

test('isManagerRole nhận manager, lead, deputy; không nhận member hoặc rỗng', () => {
  for (const role of ['manager', 'lead', 'deputy']) assert.equal(isManagerRole({ role }), true, role);
  assert.equal(isManagerRole({ role: 'member' }), false);
  assert.equal(isManagerRole(null), false);
  assert.equal(isManagerRole({}), false);
});

test('computeTeam: lead, deputy, manager vào nhóm người quản lý; member vào nhóm nhân viên', () => {
  const members = [
    { id: 'a', role: 'member' }, { id: 'b', role: 'lead' },
    { id: 'c', role: 'deputy' }, { id: 'd', role: 'manager' }
  ];
  const rows = computeTeam(members, [], { periodMonth: '2026-12' });
  assert.deepEqual(rows.map((r) => r.member.id), ['b', 'c', 'd', 'a']);
});
