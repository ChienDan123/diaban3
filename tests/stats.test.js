Dán thành file mới. Dữ liệu giả; 09/12/2026 là thứ Tư.

```js
// YÊU CẦU (KPI2): Test thống kê tiến độ KPI2-MARK:53
import assert from 'node:assert';
import { weekStart, monthKey, aggregateLogs, searchLogs } from '../src/lib/stats.js';

assert.strictEqual(weekStart('2026-12-09'), '2026-12-07');
assert.strictEqual(weekStart('2026-12-13'), '2026-12-07');
assert.strictEqual(weekStart('2026-12-14'), '2026-12-14');
assert.strictEqual(monthKey('2026-12-09'), '2026-12');

const logs = [
  { user_id: 'u1', task_id: 't1', log_date: '2026-12-07', qty: 2, note: 'Hôm nay được 2', tags: ['hồ sơ'] },
  { user_id: 'u1', task_id: 't1', log_date: '2026-12-09', qty: 1, note: '', tags: ['hồ sơ', 'gấp'] },
  { user_id: 'u2', task_id: 't2', log_date: '2026-12-14', qty: 3, note: 'Bàn giao', tags: [] },
  { user_id: 'u2', task_id: 't2', log_date: '2026-11-30', qty: 4, note: 'x', tags: ['gấp'] },
];
const toMap = (rows) => Object.fromEntries(rows.map((r) => [r.key, r.qty]));

assert.deepStrictEqual(toMap(aggregateLogs(logs, 'user')), { u2: 7, u1: 3 });
assert.strictEqual(aggregateLogs(logs, 'user')[0].key, 'u2');
assert.deepStrictEqual(toMap(aggregateLogs(logs, 'week')), { '2026-11-30': 4, '2026-12-07': 3, '2026-12-14': 3 });
assert.deepStrictEqual(aggregateLogs(logs, 'week').map((r) => r.key), ['2026-11-30', '2026-12-07', '2026-12-14']);
assert.deepStrictEqual(toMap(aggregateLogs(logs, 'month')), { '2026-11': 4, '2026-12': 6 });
assert.deepStrictEqual(toMap(aggregateLogs(logs, 'tag')), { 'hồ sơ': 3, 'gấp': 5, '(không nhãn)': 3 });
assert.deepStrictEqual(aggregateLogs([], 'user'), []);
assert.deepStrictEqual(aggregateLogs(null, 'tag'), []);

assert.strictEqual(searchLogs(logs, 'hom nay').length, 1);
assert.strictEqual(searchLogs(logs, 'BAN GIAO').length, 1);
assert.strictEqual(searchLogs(logs, '').length, 4);
assert.strictEqual(searchLogs(logs, 'khong co').length, 0);

console.log('PASS stats');
