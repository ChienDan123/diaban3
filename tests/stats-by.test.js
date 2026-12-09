// YÊU CẦU (KPI2): kiểm thống kê theo người, theo nhãn bằng dữ liệu GIẢ và kiểm ThongKe đã nối. KPI2-MARK:59
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { summarizeBy, NO_TAG } from '../src/lib/statsBy.js';

const logs = [
  { id: '1', user_id: 'u1', qty: 3, tags: ['a'] },
  { id: '2', user_id: 'u1', qty: 2, tags: ['a', 'b'] },
  { id: '3', user_id: 'u2', qty: 4, tags: [] },
  { id: '4', user_id: 'u2', qty: 99, tags: ['a'], deleted_at: '2026-12-01T00:00:00Z' },
];
const names = { u1: 'An', u2: 'Bình' };

const byUser = summarizeBy(logs, 'user', { nameOf: (id) => names[id] });
assert.deepEqual(byUser.map((r) => [r.label, r.qty, r.count]), [['An', 5, 2], ['Bình', 4, 1]]);

const byTag = summarizeBy(logs, 'tag');
assert.deepEqual(byTag.map((r) => [r.label, r.qty, r.count]), [['#a', 5, 2], [NO_TAG, 4, 1], ['#b', 2, 1]]);

assert.deepEqual(summarizeBy([], 'user'), []);
assert.deepEqual(summarizeBy(null, 'tag'), []);
assert.deepEqual(summarizeBy(logs, 'khac'), []);
assert.equal(summarizeBy([{ user_id: 'u1', qty: 'abc', tags: ['x'] }], 'tag')[0].qty, 0);

const page = fs.readFileSync(new URL('../src/pages/ThongKe.jsx', import.meta.url), 'utf8');
assert.match(page, /import \{ summarizeBy \} from '\.\.\/lib\/statsBy\.js'/);
assert.match(page, /summarizeBy\(shown, 'user', \{ nameOf \}\)/);
assert.match(page, /summarizeBy\(shown, 'tag'\)/);
assert.ok(page.includes("'Theo nguoi'") && page.includes("'Theo nhan'"), 'Excel thiếu 2 sheet mới');
assert.match(page, /validateFields\(/);
assert.match(page, /import\('xlsx'\)/);

console.log('PASS');
