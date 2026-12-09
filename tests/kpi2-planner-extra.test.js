// YÊU CẦU (KPI2): test addDays, distributeWeek, buildMessage bằng dữ liệu GIẢ. KPI2-MARK:11
import assert from 'node:assert/strict';
import { addDays, buildMessage, distributeQuota, distributeWeek, listWorkDays } from '../src/lib/planner.js';

const qtys = (r) => r.schedule.map((x) => x.qty);

// addDays qua cuối tháng, đầu tháng, cuối năm
assert.equal(addDays('2026-03-31', 1), '2026-04-01');
assert.equal(addDays('2026-03-01', -1), '2026-02-28');
assert.equal(addDays('2026-12-31', 1), '2027-01-01');

// Tuần 5 đối tượng, ngày 1 báo 0 -> còn 5 chia 4 ngày: 2,1,1,1
let w = distributeWeek({ count: 5, weekOf: '2026-03-04', today: '2026-03-02', doneBefore: 0, doneToday: 0, todayReported: true });
assert.equal(w.workDaysLeft, 5);
assert.deepEqual(qtys(w), [0, 2, 1, 1, 1]);
assert.equal(w.status, 'on_track');

// Tuần có ngày nghỉ: bỏ ngày nghỉ khỏi kế hoạch tuần
w = distributeWeek({ count: 4, weekOf: '2026-03-02', today: '2026-03-02', doneBefore: 0, doneToday: 0, holidays: ['2026-03-04'] });
assert.equal(w.workDaysLeft, 4);
assert.deepEqual(qtys(w), [1, 1, 1, 1]);

// Thông báo
const month = listWorkDays('2026-03-02', '2026-03-31');
let r = distributeQuota({ target: 100, workDays: month, today: '2026-03-02', doneBefore: 0, doneToday: 0 });
assert.equal(buildMessage(r), 'Hôm nay cần 5.');
r = distributeQuota({ target: 100, workDays: month, today: '2026-03-02', doneBefore: 0, doneToday: 10 });
assert.ok(buildMessage(r).includes('ngày mai nhẹ hơn'));
r = distributeQuota({ target: 100, workDays: month, today: '2026-03-02', doneBefore: 0, doneToday: 2 });
assert.ok(buildMessage(r).includes('Ngày mai cần 5'));
r = distributeQuota({ target: 10, workDays: month, today: '2026-03-02', doneBefore: 10, doneToday: 0 });
assert.ok(buildMessage(r).includes('hoàn thành'));
r = distributeQuota({ target: 100, workDays: [], today: '2026-04-01', doneBefore: 60, doneToday: 0 });
assert.ok(buildMessage(r).includes('thiếu 40'));

console.log('PASS: kpi2-planner-extra');
