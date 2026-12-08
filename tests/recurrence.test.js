// YÊU CẦU (KPI): kiểm sinh ngày lặp KPI-MARK:15
import test from 'node:test';
import assert from 'node:assert/strict';
import { occurrencesBetween } from '../src/lib/recurrence.js';

test('Hằng tuần thứ Hai trong tháng 12/2026', () => {
  const r = occurrencesBetween({ freq: 'weekly', interval: 1, weekdays: [1] }, '2026-12-01', '2026-12-31');
  assert.deepEqual(r, ['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']);
});

test('Hằng tháng ngày 25', () => {
  const r = occurrencesBetween({ freq: 'monthly', interval: 1, day_of_month: 25 }, '2026-12-01', '2026-12-31');
  assert.deepEqual(r, ['2026-12-25']);
});

test('Hằng ngày trong 5 ngày', () => {
  const r = occurrencesBetween({ freq: 'daily', interval: 1 }, '2026-12-01', '2026-12-05');
  assert.deepEqual(r, ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
});
