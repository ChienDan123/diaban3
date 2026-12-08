// YÊU CẦU (KPI2): test lời chào, câu động viên, huy hiệu với dữ liệu giả. KPI2-MARK:68
import assert from 'node:assert/strict';
import { getGreeting, getEncouragement, getBadges, scheduleToInfo } from '../src/lib/greeting.js';

const at = (h) => new Date(2026, 0, 5, h, 0, 0);

assert.equal(getGreeting(at(8), 'An', 3), 'Chào buổi sáng, An! Hôm nay bạn có 3 việc cần làm.');
assert.equal(getGreeting(at(12), '', 0), 'Chào buổi trưa! Hôm nay chưa có việc nào cần làm.');
assert.ok(getGreeting(at(15), 'Bình', 1).startsWith('Chào buổi chiều, Bình!'));
assert.ok(getGreeting(at(20), 'Bình', 1).startsWith('Chào buổi tối'));
assert.ok(getGreeting(at(2), 'Bình', 1).startsWith('Chào buổi tối'));

assert.equal(
  getEncouragement({ status: 'ahead', todayDone: 8, todayTarget: 5, tomorrowNeed: 4 }),
  'Vượt 3, ngày mai nhẹ hơn.'
);
assert.equal(
  getEncouragement({ status: 'behind', todayDone: 1, todayTarget: 5, tomorrowNeed: 5 }),
  'Ngày mai cần 5 để bù.'
);
assert.ok(getEncouragement({ status: 'overdue' }).includes('quá hạn'));
assert.ok(getEncouragement({ status: 'done', todayDone: 5, todayTarget: 5 }).includes('hoàn thành'));
assert.ok(getEncouragement({ status: 'on_track', todayDone: 5, todayTarget: 5 }).includes('đúng tiến độ'));
assert.ok(typeof getEncouragement() === 'string');

assert.deepEqual(getBadges({ todayDone: 5, todayTarget: 5, weekDone: 3, weekTarget: 5 }).map((b) => b.key), ['day']);
assert.deepEqual(getBadges({ todayDone: 5, todayTarget: 5, weekDone: 5, weekTarget: 5 }).map((b) => b.key), ['day', 'week']);
assert.deepEqual(getBadges({ todayDone: 0, todayTarget: 0, weekDone: 0, weekTarget: 0 }), []);

// YÊU CẦU (KPI2): scheduleToInfo nối buildSchedule với câu động viên. KPI2-MARK:69
// Dữ liệu giả: còn 9 việc, 4 ngày làm việc (cả hôm nay) mà hôm nay chưa làm: 3 ngày sau chia 9 thì ngày mai cần 3.
const hut = scheduleToInfo({ status: 'behind', remainingWorkdays: 4, leftQty: 9, todayTarget: 3, todayDone: 0 });
assert.equal(hut.tomorrowNeed, 3);
assert.equal(getEncouragement(hut), 'Ngày mai cần 3 để bù.');
const vuot = scheduleToInfo({ status: 'ahead', remainingWorkdays: 3, leftQty: 4, todayTarget: 3, todayDone: 5 });
assert.equal(vuot.tomorrowNeed, 2);
assert.equal(getEncouragement(vuot), 'Vượt 2, ngày mai nhẹ hơn.');
assert.equal(scheduleToInfo({ status: 'on_track', remainingWorkdays: 1, leftQty: 2, todayTarget: 2, todayDone: 0 }).tomorrowNeed, 0);
assert.equal(scheduleToInfo({ status: 'done', remainingWorkdays: 0, leftQty: 0, todayTarget: 0, todayDone: 0 }).tomorrowNeed, 0);
assert.deepEqual(scheduleToInfo(null), { status: 'on_track', todayDone: 0, todayTarget: 0, tomorrowNeed: 0, weekDone: 0, weekTarget: 0 });
assert.deepEqual(
  getBadges(scheduleToInfo({ status: 'on_track', remainingWorkdays: 2, leftQty: 1, todayTarget: 2, todayDone: 2 }, { done: 5, target: 5 })).map((b) => b.key),
  ['day', 'week']
);

console.log('PASS');
