// YÊU CẦU (NC): kiểm lõi chia tiến độ, dữ liệu GIẢ NC-MARK:9
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSchedule, listWorkdays, distribute, toDayNumber, fromDayNumber } from '../src/lib/schedule.js';

const base = { total: 100, startDate: '2026-12-01', deadline: '2026-12-31' };
const sum = (list) => list.reduce((s, d) => s + d.qty, 0);
const spread = (list) => {
  const v = list.map((d) => d.qty);
  return v.length ? Math.max(...v) - Math.min(...v) : 0;
};

test('ví dụ bắt buộc: 100 mục, tháng 12/2026, nghỉ thứ Bảy Chủ nhật', () => {
  assert.equal(listWorkdays('2026-12-01', '2026-12-31').length, 23);
  const r = buildSchedule({ ...base, today: '2026-12-01' });
  assert.equal(r.remainingWorkdays, 23);
  assert.equal(r.remainingQty, 100);
  assert.equal(r.todayTarget, 5);
  assert.equal(r.dailyPlan.filter((d) => d.qty === 5).length, 8);
  assert.equal(r.dailyPlan.filter((d) => d.qty === 4).length, 15);
  assert.equal(sum(r.dailyPlan), 100);
  assert.equal(r.status, 'on_track');
  assert.deepEqual(r.weeklyPlan.map((w) => w.qty), [20, 24, 20, 20, 16]);
  assert.equal(r.weeklyPlan[0].weekStart, '2026-11-30');
});

test('làm thiếu: ngày đầu chỉ làm 1 thì ngày hai chia lại 99 cho 22 ngày', () => {
  const r = buildSchedule({ ...base, today: '2026-12-02', doneByDate: { '2026-12-01': 1 } });
  assert.equal(r.remainingQty, 99);
  assert.equal(r.remainingWorkdays, 22);
  assert.equal(r.todayTarget, 5);
  assert.equal(sum(r.dailyPlan), 99);
  assert.equal(r.status, 'behind');
});

test('làm vượt: ngày đầu làm 10 thì chia lại 90 cho 22 ngày', () => {
  const r = buildSchedule({ ...base, today: '2026-12-02', doneByDate: { '2026-12-01': 10 } });
  assert.equal(r.remainingQty, 90);
  assert.equal(r.remainingWorkdays, 22);
  assert.equal(r.dailyPlan.filter((d) => d.qty === 5).length, 2);
  assert.equal(r.dailyPlan.filter((d) => d.qty === 4).length, 20);
  assert.equal(r.status, 'ahead');
});

test('làm vượt nhiều thì các ngày sau về 0', () => {
  const r = buildSchedule({ ...base, today: '2026-12-02', doneByDate: { '2026-12-01': 100 } });
  assert.equal(r.remainingQty, 0);
  assert.equal(r.todayTarget, 0);
  assert.ok(r.dailyPlan.every((d) => d.qty === 0));
  assert.equal(r.status, 'done');
  assert.equal(r.overQty, 0);
});

test('đủ sớm và phần thừa ghi vào overQty', () => {
  const r = buildSchedule({ ...base, today: '2026-12-02', doneByDate: { '2026-12-01': 105 } });
  assert.equal(r.status, 'done');
  assert.equal(r.overQty, 5);
  const same = buildSchedule({ ...base, today: '2026-12-01', doneByDate: { '2026-12-01': 100 } });
  assert.equal(same.status, 'done');
  assert.equal(same.todayTarget, 5);
  assert.equal(same.leftQty, 0);
});

test('quá hạn: hết ngày làm việc mà còn thiếu', () => {
  const r = buildSchedule({ ...base, today: '2027-01-02', doneByDate: { '2026-12-10': 60 } });
  assert.equal(r.status, 'overdue');
  assert.equal(r.remainingWorkdays, 0);
  assert.deepEqual(r.dailyPlan, []);
  assert.equal(r.shortQty, 40);
  assert.equal(r.todayTarget, 0);
});

test('ngày cuối: dồn hết phần còn lại vào hôm nay', () => {
  const r = buildSchedule({ ...base, today: '2026-12-31', doneByDate: { '2026-12-01': 96 } });
  assert.equal(r.remainingWorkdays, 1);
  assert.equal(r.todayTarget, 4);
  assert.deepEqual(r.dailyPlan, [{ date: '2026-12-31', qty: 4 }]);
  assert.equal(r.status, 'on_track');
});

test('hạn rơi vào cuối tuần: chỉ chia cho ngày làm việc trước đó', () => {
  const input = { total: 10, startDate: '2026-12-01', deadline: '2026-12-06' };
  const r = buildSchedule({ ...input, today: '2026-12-01' });
  assert.deepEqual(r.dailyPlan, [
    { date: '2026-12-01', qty: 3 }, { date: '2026-12-02', qty: 3 },
    { date: '2026-12-03', qty: 2 }, { date: '2026-12-04', qty: 2 }
  ]);
  const late = buildSchedule({ ...input, today: '2026-12-05', doneByDate: { '2026-12-01': 4 } });
  assert.equal(late.status, 'overdue');
  assert.equal(late.shortQty, 6);
  assert.equal(late.todayTarget, 0);
});

test('có ngày nghỉ', () => {
  const input = { startDate: '2026-12-01', deadline: '2026-12-04', today: '2026-12-01', holidays: ['2026-12-02'] };
  assert.deepEqual(buildSchedule({ ...input, total: 9 }).dailyPlan.map((d) => [d.date, d.qty]),
    [['2026-12-01', 3], ['2026-12-03', 3], ['2026-12-04', 3]]);
  assert.deepEqual(buildSchedule({ ...input, total: 10 }).dailyPlan.map((d) => d.qty), [4, 3, 3]);
});

test('tính thêm thứ Bảy và Chủ nhật, gộp theo tuần', () => {
  const r = buildSchedule({
    total: 7, startDate: '2026-12-01', deadline: '2026-12-07', today: '2026-12-01', workdays: [1, 2, 3, 4, 5, 6, 7]
  });
  assert.equal(r.dailyPlan.length, 7);
  assert.ok(r.dailyPlan.every((d) => d.qty === 1));
  assert.deepEqual(r.weeklyPlan.map((w) => [w.weekStart, w.qty, w.days]), [['2026-11-30', 6, 6], ['2026-12-07', 1, 1]]);
});

test('chỉ tiêu theo tuần dùng chính hàm này với hạn là hết tuần', () => {
  const week = { total: 5, startDate: '2026-12-07', deadline: '2026-12-13' };
  const r = buildSchedule({ ...week, today: '2026-12-07' });
  assert.deepEqual(r.dailyPlan.map((d) => d.qty), [1, 1, 1, 1, 1]);
  assert.equal(r.weeklyPlan[0].weekEnd, '2026-12-13');
  const mid = buildSchedule({ ...week, today: '2026-12-09' });
  assert.deepEqual(mid.dailyPlan.map((d) => d.qty), [2, 2, 1]);
});

test('hôm nay trước ngày bắt đầu và cuối tuần không có chỉ tiêu', () => {
  const early = buildSchedule({ ...base, today: '2026-11-25' });
  assert.equal(early.remainingWorkdays, 23);
  assert.equal(early.status, 'on_track');
  const sat = buildSchedule({ ...base, today: '2026-12-05' });
  assert.equal(sat.todayTarget, 0);
  assert.equal(sum(sat.dailyPlan), 100);
});

test('ngày không hợp lệ bị từ chối, hàm ngày không phụ thuộc múi giờ', () => {
  assert.throws(() => buildSchedule({ ...base, today: '2026-02-31' }));
  assert.throws(() => buildSchedule({ ...base, today: 'abc' }));
  assert.equal(fromDayNumber(toDayNumber('2026-12-08')), '2026-12-08');
  assert.deepEqual(distribute(7, 3), [3, 2, 2]);
});

test('tổng dailyPlan luôn bằng remainingQty và hai ngày chênh nhau tối đa 1', () => {
  let seed = 7;
  const next = (n) => {
    seed = (seed * 48271) % 2147483647;
    return seed % n;
  };
  for (let i = 0; i < 300; i++) {
    const total = next(300);
    const today = fromDayNumber(toDayNumber('2026-11-25') + next(50));
    const done = next(total + 20);
    const r = buildSchedule({
      total, startDate: '2026-12-01', deadline: '2026-12-31', today,
      doneByDate: { '2026-11-20': done },
      workdays: next(2) ? [1, 2, 3, 4, 5, 6, 7] : [1, 2, 3, 4, 5],
      holidays: ['2026-12-25']
    });
    assert.equal(r.remainingQty, Math.max(0, total - done));
    if (r.remainingWorkdays > 0) {
      assert.equal(sum(r.dailyPlan), r.remainingQty);
      assert.ok(spread(r.dailyPlan) <= 1);
      assert.equal(r.todayTarget, r.dailyPlan[0].date === today ? r.dailyPlan[0].qty : 0);
    } else {
      assert.deepEqual(r.dailyPlan, []);
      assert.equal(r.shortQty, r.leftQty);
    }
  }
});
