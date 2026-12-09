// YÊU CẦU (KPI2): kiểm thẻ Hôm nay bằng buildSchedule thật và dữ liệu GIẢ. KPI2-MARK:55
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { todayLine } from '../src/lib/todayCard.js';
import { getEncouragement, scheduleToInfo } from '../src/lib/greeting.js';
import { buildSchedule } from '../src/lib/schedule.js';

assert.equal(todayLine({ todayTarget: 5, todayDone: 2 }), 'Hôm nay cần 5 · Đã làm 2 · Còn lại 3');
assert.equal(todayLine({ todayTarget: 5, todayDone: 9 }), 'Hôm nay cần 5 · Đã làm 9 · Còn lại 0');
assert.equal(todayLine({}), 'Hôm nay cần 0 · Đã làm 0 · Còn lại 0');
assert.equal(todayLine(null), 'Hôm nay cần 0 · Đã làm 0 · Còn lại 0');

// Tháng 12/2026 nghỉ 25/12 còn 22 ngày làm việc; chỉ tiêu 100 nên hôm nay cần 5.
const base = { total: 100, startDate: '2026-12-01', deadline: '2026-12-31', today: '2026-12-01', holidays: ['2026-12-25'] };

const short = buildSchedule({ ...base, doneByDate: { '2026-12-01': 1 } });
assert.equal(short.todayTarget, 5);
assert.equal(short.todayDone, 1);
assert.equal(todayLine(short), 'Hôm nay cần 5 · Đã làm 1 · Còn lại 4');
assert.equal(getEncouragement(scheduleToInfo(short)), 'Ngày mai cần 5 để bù.');

const over = buildSchedule({ ...base, doneByDate: { '2026-12-01': 10 } });
assert.equal(todayLine(over), 'Hôm nay cần 5 · Đã làm 10 · Còn lại 0');
assert.equal(getEncouragement(scheduleToInfo(over)), 'Vượt 5, ngày mai nhẹ hơn.');

const plan = fs.readFileSync(new URL('../src/components/TodayPlan.jsx', import.meta.url), 'utf8');
assert.match(plan, /import \{ todayLine \} from '\.\.\/lib\/todayCard\.js'/);
assert.match(plan, /\{todayLine\(s\)\}/);
assert.ok(!plan.includes('surplusMessage'), 'TodayPlan còn gọi hàm đã bỏ');
assert.ok(!plan.includes('Hôm nay cần làm:'), 'TodayPlan còn chữ cũ');
assert.ok(plan.includes('getEncouragement(info)'), 'TodayPlan mất câu động viên');
assert.match(plan, /Chỉ nhập nội dung không mật/);

console.log('PASS');
