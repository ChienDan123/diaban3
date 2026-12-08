(trống, file mới)

THAY BẰNG:

```js
// YÊU CẦU (KPI2): kiểm tra lõi chia chỉ tiêu bằng dữ liệu giả. KPI2-MARK:11
import assert from 'node:assert/strict';
import { splitEvenly, listWorkDays, distributeQuota, distributeWeek, encouragement } from '../src/lib/planner.js';

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('ok - ' + name);
  } catch (e) {
    console.error('FAIL - ' + name);
    console.error(e.message);
    process.exitCode = 1;
  }
}
const count = (arr, v) => arr.filter((x) => x === v).length;
const MONTH = listWorkDays('2026-03-01', '2026-03-31');
const base = { workDays: MONTH, today: MONTH[0], doneBefore: 0 };

test('tháng 3/2026 có 22 ngày làm việc', () => {
  assert.equal(MONTH.length, 22);
});

test('chỉ tiêu 100 trên 22 ngày: 12 ngày đầu 5, 10 ngày sau 4', () => {
  const r = distributeQuota({ ...base, target: 100, todayDone: 0 });
  const q = r.days.map((d) => d.qty);
  assert.equal(q.length, 22);
  assert.equal(count(q.slice(0, 12), 5), 12);
  assert.equal(count(q.slice(12), 4), 10);
  assert.equal(q.reduce((a, b) => a + b, 0), 100);
  assert.equal(r.todayNeed, 5);
  assert.equal(r.workDaysLeft, 22);
  assert.equal(r.status, 'on_track');
  assert.equal(r.weeks.length, 5);
});

test('hôm nay làm 1: còn 99 chia 21 ngày, 15 ngày đầu 5, 6 ngày sau 4', () => {
  const r = distributeQuota({ ...base, target: 100, todayDone: 1 });
  const f = r.days.filter((d) => !d.isToday).map((d) => d.qty);
  assert.equal(r.remaining, 99);
  assert.equal(f.length, 21);
  assert.equal(count(f.slice(0, 15), 5), 15);
  assert.equal(count(f.slice(15), 4), 6);
  assert.equal(r.todayNeed, 5);
  assert.equal(r.todayRemaining, 4);
});

test('hôm nay làm 10: còn 90 chia 21 ngày, 6 ngày đầu 5, 15 ngày sau 4', () => {
  const r = distributeQuota({ ...base, target: 100, todayDone: 10 });
  const f = r.days.filter((d) => !d.isToday).map((d) => d.qty);
  assert.equal(r.remaining, 90);
  assert.equal(count(f.slice(0, 6), 5), 6);
  assert.equal(count(f.slice(6), 4), 15);
  assert.equal(r.status, 'ahead');
  assert.equal(r.todayExtra, 5);
  assert.ok(encouragement(r).includes('Vượt 5'));
});

test('kế hoạch tuần 5 đối tượng, ngày 1 làm 0 (đã chốt): còn 5 chia 4 ngày, ngày đầu 2, còn lại 1', () => {
  const r = distributeWeek({ count: 5, today: '2026-03-02', doneBefore: 0, todayDone: 0, dayClosed: true });
  assert.equal(r.days.length, 5);
  assert.equal(r.todayNeed, 1);
  assert.deepEqual(r.days.filter((d) => !d.isToday).map((d) => d.qty), [2, 1, 1, 1]);
  assert.equal(r.status, 'behind');
});

test('thiếu mà hết hạn thì overdue và ghi số còn thiếu', () => {
  const a = distributeQuota({ target: 10, workDays: [], today: '2026-03-06', doneBefore: 4, todayDone: 0 });
  assert.equal(a.status, 'overdue');
  assert.equal(a.missing, 6);
  const b = distributeQuota({ target: 10, workDays: ['2026-03-06'], today: '2026-03-06', doneBefore: 4, todayDone: 3, dayClosed: true });
  assert.equal(b.status, 'overdue');
  assert.equal(b.missing, 3);
  const c = distributeQuota({ target: 10, workDays: ['2026-03-06'], today: '2026-03-06', doneBefore: 4, todayDone: 3 });
  assert.notEqual(c.status, 'overdue');
});

test('ngày nghỉ, thứ Bảy, Chủ nhật được bỏ qua', () => {
  assert.deepEqual(
    listWorkDays('2026-03-02', '2026-03-08', { holidays: ['2026-03-04'] }),
    ['2026-03-02', '2026-03-03', '2026-03-05', '2026-03-06']
  );
  assert.deepEqual(
    listWorkDays('2026-03-02', '2026-03-08', { weekdays: [1, 2, 3, 4, 5, 6], holidays: ['2026-03-04'] }),
    ['2026-03-02', '2026-03-03', '2026-03-05', '2026-03-06', '2026-03-07']
  );
  for (const d of MONTH) {
    const wd = new Date(d + 'T00:00:00Z').getUTCDay();
    assert.ok(wd !== 0 && wd !== 6);
  }
});

test('vượt chỉ tiêu thì done', () => {
  const r = distributeQuota({ target: 10, workDays: MONTH, today: MONTH[0], doneBefore: 8, todayDone: 5 });
  assert.equal(r.status, 'done');
  assert.equal(r.remaining, 0);
  assert.equal(r.over, 3);
  assert.ok(r.days.every((d) => d.qty === 0));
});

test('chia cho 0 ngày và dữ liệu rỗng không lỗi', () => {
  assert.deepEqual(splitEvenly(5, 0), []);
  assert.deepEqual(splitEvenly(7, 3), [3, 2, 2]);
  assert.doesNotThrow(() => distributeQuota());
  const r = distributeQuota({ target: 5, workDays: [], doneBefore: 0, todayDone: 0 });
  assert.equal(r.status, 'overdue');
  assert.equal(r.missing, 5);
  assert.equal(r.days.length, 0);
});

test('hụt chỉ tiêu: ngày mai cần bù', () => {
  const r = distributeQuota({ ...base, target: 100, todayDone: 0, dayClosed: true });
  const f = r.days.filter((d) => !d.isToday).map((d) => d.qty);
  assert.equal(f.length, 21);
  assert.equal(count(f.slice(0, 16), 5), 16);
  assert.equal(count(f.slice(16), 4), 5);
  assert.equal(r.tomorrowNeed, 5);
  assert.equal(r.status, 'behind');
  assert.ok(encouragement(r).includes('Ngày mai cần 5 để bù'));
});

test('xét giữa tháng và hôm nay là ngày nghỉ', () => {
  const mid = distributeQuota({ target: 32, workDays: MONTH, today: '2026-03-10', doneBefore: 0, todayDone: 0 });
  assert.equal(mid.workDaysLeft, 16);
  assert.equal(mid.todayNeed, 2);
  const sat = distributeQuota({ target: 17, workDays: MONTH, today: '2026-03-07', doneBefore: 0, todayDone: 0 });
  assert.equal(sat.workDaysLeft, 17);
  assert.equal(sat.todayNeed, 0);
  assert.ok(sat.days.every((d) => !d.isToday));
});

console.log(process.exitCode ? 'FAIL' : 'PASS (' + passed + ' kiểm tra)');
