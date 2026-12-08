// YÊU CẦU (KPI): kiểm công thức chấm điểm bằng node:test KPI-MARK:12
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  reworkCap, reminderCap, computeScores, computeKpi, computeTotal,
  ratingOfTotal, groupOfKpi, computeD, computeMember, fmt2, fmt4
} from '../src/lib/scoring.js';

const DUE = '2026-12-15';
const mk = (over = {}) => ({
  base_points: 50, planned_qty: 1, done_qty: 1, on_time_qty: 1, late_qty: 0,
  rework_count: 0, reminder_count: 0, quality_level: 'ok', status: 'done',
  deleted_at: null, due_date: DUE, completed_at: DUE, ...over
});

test('Bộ mẫu giao 335, chất lượng 314.5, tiến độ 335 → A=1, B=0.939, C=1, KPI=97.97', () => {
  const tasks = [
    mk({ base_points: 100 }),
    mk({ base_points: 80 }),
    mk({ base_points: 50 }),
    mk({ base_points: 23 }),
    mk({ base_points: 82, rework_count: 1 })
  ];
  const s = computeScores(tasks);
  assert.equal(s.assigned, 335);
  assert.equal(s.quality, 314.5);
  assert.equal(s.progress, 335);
  assert.equal(s.a, 1);
  assert.equal(s.b, 0.939);
  assert.equal(s.c, 1);
  const kpi = computeKpi({ a: s.a, b: s.b, c: s.c });
  assert.equal(kpi, 97.97);
});

test('Bậc hệ số sửa: 0→1.2; 1→0.75; 2–4→0.5; 5–6→0.25; ≥7→0', () => {
  assert.equal(reworkCap(0), 1.2);
  assert.equal(reworkCap(1), 0.75);
  assert.equal(reworkCap(2), 0.5);
  assert.equal(reworkCap(3), 0.5);
  assert.equal(reworkCap(4), 0.5);
  assert.equal(reworkCap(5), 0.25);
  assert.equal(reworkCap(6), 0.25);
  assert.equal(reworkCap(7), 0);
  assert.equal(reworkCap(20), 0);
});

test('Bậc hệ số nhắc: 0→1.2; 1→0.75; 2→0.5; 3→0.25; ≥4→0', () => {
  assert.equal(reminderCap(0), 1.2);
  assert.equal(reminderCap(1), 0.75);
  assert.equal(reminderCap(2), 0.5);
  assert.equal(reminderCap(3), 0.25);
  assert.equal(reminderCap(4), 0);
});

test('Người phụ trách có D: KPI=(A+B+C+D)/4×100', () => {
  assert.equal(computeKpi({ a: 1, b: 1, c: 1, d: 0.5, isLeader: true }), 87.5);
  assert.equal(computeKpi({ a: 1, b: 1, c: 1, d: 0, isLeader: false }), 100);
});

test('Tổng = E + KPI×0.7; E mặc định 30, chặn trên 30', () => {
  assert.equal(computeTotal(97.97, 30), 98.58);
  assert.equal(computeTotal(100, 999), 100);
});

test('Nhóm theo KPI: ≥70 →1; 50–<70 →2; <50 →3', () => {
  assert.equal(groupOfKpi(70), 1);
  assert.equal(groupOfKpi(69.99), 2);
  assert.equal(groupOfKpi(50), 2);
  assert.equal(groupOfKpi(49.99), 3);
});

test('Xếp loại biên 49.99/50/69.99/70/89.99/90', () => {
  assert.equal(ratingOfTotal(49.99), 'Không hoàn thành');
  assert.equal(ratingOfTotal(50), 'Hoàn thành');
  assert.equal(ratingOfTotal(69.99), 'Hoàn thành');
  assert.equal(ratingOfTotal(70), 'Hoàn thành tốt');
  assert.equal(ratingOfTotal(89.99), 'Hoàn thành tốt');
  assert.equal(ratingOfTotal(90), 'Hoàn thành xuất sắc');
});

test('computeD trả tỷ lệ đạt từ mức Hoàn thành trở lên', () => {
  assert.equal(computeD([90, 70, 50, 30]), 0.75);
  assert.equal(computeD([]), 0);
});

test('computeMember trả đủ trường a/b/c/kpi/total/group_no/rating', () => {
  const r = computeMember([mk()], { isLeader: false });
  for (const k of ['a', 'b', 'c', 'kpi', 'total', 'group_no', 'rating', 'common_score']) {
    assert.ok(k in r, 'thiếu ' + k);
  }
});

test('fmt2 hiển thị dấu phẩy Việt Nam, fmt4 giữ 4 chữ số', () => {
  assert.equal(fmt2(97.9667), '97,97');
  assert.equal(fmt2(0), '0,00');
  assert.equal(fmt4(0.9388), '0,9388');
});
