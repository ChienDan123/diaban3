// YÊU CẦU (KPI2): kiểm tra lõi chia chỉ tiêu bằng dữ liệu GIẢ. KPI2-MARK:11
import assert from 'node:assert/strict';
import { distributeQuota, listWorkDays, weekStartOf, friendlyMessage } from '../src/lib/planner.js';

let total = 0;
let failed = 0;
function t(name, fn) {
  total++;
  try {
    fn();
    console.log('  ok   ' + name);
  } catch (e) {
    failed++;
    console.log('  LỖI  ' + name + ': ' + e.message);
  }
}
const planned = (r) => r.days.map((d) => d.planned);
const fill = (n, v) => Array(n).fill(v);

const sep = listWorkDays('2026-09-01', '2026-09-30');
const base = { target: 100, workDays: sep, today: '2026-09-01', doneBeforeToday: 0, doneToday: 0 };

t('tháng 9/2026 có 22 ngày làm việc', () => {
  assert.equal(sep.length, 22);
});

t('100 chia 22 ngày: 12 ngày đầu 5, 10 ngày sau 4', () => {
  const r = distributeQuota(base);
  const p = planned(r);
  assert.equal(p.length, 22);
  assert.deepEqual(p.slice(0, 12), fill(12, 5));
  assert.deepEqual(p.slice(12), fill(10, 4));
  assert.equal(r.todayNeed, 5);
  assert.equal(r.workDaysLeft, 22);
  assert.equal(r.status, 'on_track');
});

t('hôm nay làm 1 (kế hoạch 5): còn 99 chia 21 ngày, 15 ngày đầu 5, 6 ngày sau 4', () => {
  const r = distributeQuota({ ...base, doneToday: 1 });
  const fut = planned(r).slice(1);
  assert.equal(r.remaining, 99);
  assert.equal(r.todayNeed, 5);
  assert.equal(fut.length, 21);
  assert.deepEqual(fut.slice(0, 15), fill(15, 5));
  assert.deepEqual(fut.slice(15), fill(6, 4));
  assert.equal(r.status, 'on_track');
});

t('hôm nay làm 10: còn 90 chia 21 ngày, 6 ngày đầu 5, 15 ngày sau 4', () => {
  const r = distributeQuota({ ...base, doneToday: 10 });
  const fut = planned(r).slice(1);
  assert.equal(r.remaining, 90);
  assert.deepEqual(fut.slice(0, 6), fill(6, 5));
  assert.deepEqual(fut.slice(6), fill(15, 4));
  assert.equal(r.status, 'ahead');
  assert.equal(r.overToday, 5);
});

const week = listWorkDays('2026-09-07', '2026-09-11');
t('tuần 5 đối tượng, 5 ngày, ngày 1 làm 0: còn 5 chia 4 ngày, ngày đầu 2, còn lại 1', () => {
  const input = { target: 5, workDays: week, today: '2026-09-07', doneBeforeToday: 0, doneToday: 0, dayClosed: true };
  const r = distributeQuota(input);
  assert.equal(r.todayNeed, 1);
  assert.deepEqual(planned(r).slice(1), [2, 1, 1, 1]);
  assert.equal(r.nextDayNeed, 2);
  assert.equal(r.status, 'behind');
  const r2 = distributeQuota({ ...input, dayClosed: false, reported: true });
  assert.deepEqual(planned(r2).slice(1), [2, 1, 1, 1]);
  assert.equal(r2.status, 'on_track');
});

t('qua hạn còn thiếu: overdue và ghi số còn thiếu', () => {
  const r = distributeQuota({ target: 10, workDays: [], today: '2026-09-30', doneBeforeToday: 6, doneToday: 0 });
  assert.equal(r.status, 'overdue');
  assert.equal(r.shortfall, 4);
  const r2 = distributeQuota({ target: 10, workDays: ['2026-09-30'], today: '2026-09-30', doneBeforeToday: 6, doneToday: 2, dayClosed: true });
  assert.equal(r2.status, 'overdue');
  assert.equal(r2.shortfall, 2);
});

t('ngày nghỉ và thứ Bảy/Chủ nhật được bỏ qua', () => {
  assert.deepEqual(
    listWorkDays('2026-09-04', '2026-09-09', { holidays: ['2026-09-07'] }),
    ['2026-09-04', '2026-09-08', '2026-09-09']
  );
  assert.deepEqual(
    listWorkDays('2026-09-04', '2026-09-09', { holidays: ['2026-09-07'], workWeekdays: [1, 2, 3, 4, 5, 6] }),
    ['2026-09-04', '2026-09-05', '2026-09-08', '2026-09-09']
  );
});

t('hôm nay là thứ Bảy: hôm nay cần 0, chia đều cho các ngày làm việc sau', () => {
  const wd = listWorkDays('2026-09-05', '2026-09-11');
  const r = distributeQuota({ target: 10, workDays: wd, today: '2026-09-05', doneBeforeToday: 0, doneToday: 0 });
  assert.equal(r.todayNeed, 0);
  assert.equal(r.workDaysLeft, 5);
  assert.deepEqual(planned(r), fill(5, 2));
});

t('vượt chỉ tiêu: done và ghi số vượt; làm trước kế hoạch: ahead', () => {
  const r = distributeQuota({ target: 10, workDays: week, today: '2026-09-07', doneBeforeToday: 6, doneToday: 6 });
  assert.equal(r.status, 'done');
  assert.equal(r.surplus, 2);
  assert.equal(r.remaining, 0);
  const r2 = distributeQuota({ target: 10, workDays: week, today: '2026-09-07', doneBeforeToday: 0, doneToday: 4 });
  assert.equal(r2.status, 'ahead');
});

t('chia cho 0 ngày không lỗi', () => {
  const a = distributeQuota({ target: 0, workDays: [], today: '2026-09-07' });
  assert.equal(a.status, 'done');
  assert.equal(a.workDaysLeft, 0);
  const b = distributeQuota({ target: 5, workDays: [], today: '2026-09-07' });
  assert.equal(b.status, 'overdue');
  assert.equal(b.shortfall, 5);
  const c = distributeQuota();
  assert.equal(c.status, 'done');
});

t('tổng kế hoạch luôn khớp phần còn lại', () => {
  for (let target = 0; target <= 60; target++) {
    for (let n = 1; n <= 8; n++) {
      for (const doneToday of [0, 1, 7]) {
        const wd = Array.from({ length: n }, (_, i) => '2026-09-' + String(7 + i).padStart(2, '0'));
        const r = distributeQuota({ target, workDays: wd, today: wd[0], doneBeforeToday: 0, doneToday });
        const rows = doneToday > 0 ? r.days.slice(1) : r.days;
        if (rows.length === 0) continue;
        const sum = rows.reduce((s, d) => s + d.planned, 0);
        assert.equal(sum, r.remaining, `target=${target} n=${n} done=${doneToday}`);
      }
    }
  }
});

t('tuần bắt đầu thứ Hai và tổng tuần khớp tổng ngày', () => {
  assert.equal(weekStartOf('2026-09-13'), '2026-09-07');
  assert.equal(weekStartOf('2026-09-07'), '2026-09-07');
  const r = distributeQuota(base);
  const sumDays = r.days.reduce((s, d) => s + d.planned, 0);
  const sumWeeks = r.weeks.reduce((s, w) => s + w.planned, 0);
  assert.equal(sumDays, sumWeeks);
  assert.equal(sumDays, 100);
});

t('câu thông báo thân thiện', () => {
  assert.ok(friendlyMessage(distributeQuota({ ...base, doneToday: 10 })).includes('Vượt'));
  assert.ok(friendlyMessage(distributeQuota({ ...base, doneBeforeToday: 100 })).includes('hoàn thành'));
});

if (failed > 0) {
  console.log(`FAIL planner.test.js (${total - failed}/${total})`);
  process.exit(1);
}
console.log(`PASS planner.test.js (${total}/${total})`);
