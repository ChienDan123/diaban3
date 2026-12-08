// YÊU CẦU (KPI): kiểm lọc đầu việc và danh mục KPI-MARK:56
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTaskFilter, toLocalIso, listCatalog, decideCatalog, promoteToShared } from '../src/lib/data.js';

const fake = () => {
  const calls = [];
  const q = {
    calls,
    is: (...a) => { calls.push(['is', ...a]); return q; },
    eq: (...a) => { calls.push(['eq', ...a]); return q; }
  };
  return q;
};

test('lọc tháng 30 ngày và thùng rác', () => {
  assert.deepEqual(applyTaskFilter(fake(), { periodMonth: '2026-11' }).calls,
    [['is', 'deleted_at', null], ['eq', 'period_month', '2026-11-01']]);
  assert.deepEqual(applyTaskFilter(fake(), { includeDeleted: true }).calls, []);
});

test('ngày theo giờ máy', () => {
  assert.equal(toLocalIso(new Date(2026, 10, 30, 0, 30)), '2026-11-30');
});

test('quản lý thấy mục riêng, đưa lên chung một lần, từ chối được', async () => {
  const opts = { userId: 'u-manager', allPersonal: true };
  const personal = await listCatalog('personal', opts);
  const item = personal.find((c) => c.id === 'c-4');
  assert.ok(item);
  const first = await promoteToShared(item, 'u-manager');
  const second = await promoteToShared(item, 'u-manager');
  assert.equal(first.id, second.id);
  assert.equal(first.source_item_id, 'c-4');
  await decideCatalog('c-6', 'rejected');
  assert.ok(!(await listCatalog('pending', opts)).some((c) => c.id === 'c-6'));
});
