Dán thành file mới.

```js
// YÊU CẦU (KPI2): Test lời chào, câu động viên, huy hiệu KPI2-MARK:51
import assert from 'node:assert';
import { greeting, greetingLine, encourage, achievementBadges } from '../src/lib/motivation.js';

assert.strictEqual(greeting(8), 'Chào buổi sáng');
assert.strictEqual(greeting(12), 'Chào buổi trưa');
assert.strictEqual(greeting(15), 'Chào buổi chiều');
assert.strictEqual(greeting(20), 'Chào buổi tối');
assert.strictEqual(greeting(NaN), 'Xin chào');
assert.strictEqual(
  greetingLine({ name: 'An', hour: 9, taskCount: 3 }),
  'Chào buổi sáng, An! Hôm nay bạn có 3 việc cần theo dõi.'
);
assert.ok(greetingLine({ hour: 9, taskCount: 0 }).includes('chưa có việc nào'));

assert.ok(encourage({ status: 'ahead', needToday: 5, doneToday: 7 }).includes('Vượt 2, ngày mai nhẹ hơn'));
const behind = encourage({ status: 'behind', needToday: 5, doneToday: 3, nextDayNeed: 6 });
assert.ok(behind.includes('còn 2'));
assert.ok(behind.includes('ngày mai cần 6 để bù'));
assert.ok(!encourage({ status: 'behind', needToday: 5, doneToday: 3 }).includes('ngày mai cần'));
assert.ok(encourage({ status: 'overdue', remaining: 4 }).includes('thiếu 4'));
assert.ok(encourage({ status: 'done' }).length > 0);
assert.ok(encourage({ status: 'on_track', needToday: 5, doneToday: 5 }).includes('chỉ tiêu'));
assert.ok(encourage({ status: 'on_track', needToday: 5, doneToday: 0 }).includes('cần 5'));

assert.deepStrictEqual(achievementBadges({ doneToday: 5, needToday: 5, weekDone: 3, weekTarget: 5 }), ['Đạt chỉ tiêu ngày']);
assert.deepStrictEqual(
  achievementBadges({ doneToday: 5, needToday: 5, weekDone: 5, weekTarget: 5 }),
  ['Đạt chỉ tiêu ngày', 'Đạt chỉ tiêu tuần']
);
assert.deepStrictEqual(achievementBadges({ doneToday: 0, needToday: 0, weekDone: 0, weekTarget: 0 }), []);

console.log('PASS motivation');
