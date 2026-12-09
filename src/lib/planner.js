(trống, file mới)

THAY BẰNG:

```js
// YÊU CẦU (KPI2): lõi chia chỉ tiêu theo ngày làm việc, hàm thuần không phụ thuộc React/Supabase. KPI2-MARK:10
// Mọi ngày là chuỗi 'YYYY-MM-DD'. Mọi số lượng là số nguyên không âm.

const DAY_MS = 86400000;

function toInt(n) {
  const v = Math.round(Number(n));
  return Number.isFinite(v) && v > 0 ? v : 0;
}
function parseISO(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}
function fmtISO(ms) {
  const d = new Date(ms);
  return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
}

export function addDays(iso, n) {
  return fmtISO(parseISO(iso) + n * DAY_MS);
}

// Thứ Hai của tuần chứa ngày iso
export function weekStartOf(iso) {
  const wd = new Date(parseISO(iso)).getUTCDay(); // 0 = Chủ nhật
  return addDays(iso, -((wd + 6) % 7));
}

// Danh sách ngày làm việc trong [fromISO, toISO]. weekdays: 0 = Chủ nhật ... 6 = Thứ bảy (mặc định thứ Hai–thứ Sáu)
export function listWorkDays(fromISO, toISO, opts = {}) {
  const weekdays = Array.isArray(opts.weekdays) ? opts.weekdays : [1, 2, 3, 4, 5];
  const hol = new Set(opts.holidays || []);
  const out = [];
  if (!fromISO || !toISO) return out;
  const end = parseISO(toISO);
  for (let t = parseISO(fromISO); t <= end; t += DAY_MS) {
    const iso = fmtISO(t);
    if (weekdays.includes(new Date(t).getUTCDay()) && !hol.has(iso)) out.push(iso);
  }
  return out;
}

// Chia đều total cho n ngày: phần dư cộng 1 cho các ngày ĐẦU. n <= 0 thì trả mảng rỗng.
export function splitEvenly(total, n) {
  const days = Math.trunc(Number(n));
  if (!(days > 0)) return [];
  const t = toInt(total);
  const base = Math.floor(t / days);
  const extra = t % days;
  return Array.from({ length: days }, (_, i) => base + (i < extra ? 1 : 0));
}

function groupWeeks(rows) {
  const map = new Map();
  for (const r of rows) {
    const k = weekStartOf(r.date);
    const w = map.get(k) || { weekStart: k, qty: 0, done: 0, days: 0 };
    w.qty += r.qty;
    w.done += r.done;
    w.days += 1;
    map.set(k, w);
  }
  return [...map.values()];
}

/**
 * Vào: { target, workDays, today, doneBefore, todayDone, dayClosed }
 *  - workDays: các ngày làm việc từ hôm nay (hoặc ngày xét) đến hạn cuối
 *  - doneBefore: tổng đã làm tới hết ngày hôm trước
 *  - todayDone: đã làm hôm nay
 *  - dayClosed (tùy chọn): true khi ngày hôm nay đã chốt, phần thiếu được dồn sang các ngày sau
 * Ra: { remaining, over, missing, workDaysLeft, todayNeed, todayDone, todayRemaining, todayExtra,
 *       tomorrowNeed, days[{date, qty, done, isToday}], weeks[], status }
 * status: 'on_track' | 'ahead' | 'behind' | 'overdue' | 'done'
 */
export function distributeQuota(input = {}) {
  const target = toInt(input.target);
  const doneBefore = toInt(input.doneBefore);
  const todayDone = toInt(input.todayDone);
  const closed = !!input.dayClosed;

  const all = [...new Set(Array.isArray(input.workDays) ? input.workDays : [])].sort();
  const today = input.today || all[0] || null;
  const days = today ? all.filter((d) => d >= today) : [];
  const hasToday = days.length > 0 && days[0] === today;
  const future = hasToday ? days.slice(1) : days;

  const rawRemaining = target - doneBefore - todayDone;
  const remaining = Math.max(0, rawRemaining);
  const over = Math.max(0, -rawRemaining);
  const remainingBefore = Math.max(0, target - doneBefore);
  const todayNeed = hasToday ? splitEvenly(remainingBefore, days.length)[0] : 0;
  const settled = closed || todayDone > 0;

  let rows;
  if (rawRemaining <= 0) {
    rows = days.map((d) => ({ date: d, qty: 0, done: d === today ? todayDone : 0, isToday: d === today }));
  } else if (hasToday && !settled) {
    const q = splitEvenly(remainingBefore, days.length);
    rows = days.map((d, i) => ({ date: d, qty: q[i], done: i === 0 ? todayDone : 0, isToday: i === 0 }));
  } else {
    const q = splitEvenly(remaining, future.length);
    rows = [];
    if (hasToday) rows.push({ date: today, qty: todayNeed, done: todayDone, isToday: true });
    future.forEach((d, i) => rows.push({ date: d, qty: q[i], done: 0, isToday: false }));
  }

  const noTimeLeft = future.length === 0 && (!hasToday || closed);
  let status;
  if (rawRemaining <= 0) status = 'done';
  else if (noTimeLeft) status = 'overdue';
  else if (hasToday && todayDone > todayNeed) status = 'ahead';
  else if (!hasToday || todayDone >= todayNeed) status = 'on_track';
  else status = closed ? 'behind' : 'on_track';

  const firstFuture = rows.find((r) => !r.isToday);
  return {
    remaining,
    over,
    missing: status === 'overdue' ? rawRemaining : 0,
    workDaysLeft: days.length,
    todayNeed,
    todayDone,
    todayRemaining: Math.max(0, todayNeed - todayDone),
    todayExtra: Math.max(0, todayDone - todayNeed),
    tomorrowNeed: firstFuture ? firstFuture.qty : 0,
    days: rows,
    weeks: groupWeeks(rows),
    status,
  };
}

// Kế hoạch tuần: tuần này làm với N đối tượng thì chỉ tiêu tuần = N, chia trên các ngày làm việc còn lại trong tuần.
export function distributeWeek({ count, today, weekdays, holidays, doneBefore, todayDone, dayClosed } = {}) {
  if (!today) return distributeQuota({ target: count, workDays: [] });
  const weekEnd = addDays(weekStartOf(today), 6);
  const workDays = listWorkDays(today, weekEnd, { weekdays, holidays });
  return distributeQuota({ target: count, workDays, today, doneBefore, todayDone, dayClosed });
}

// Câu động viên ngắn theo kết quả
export function encouragement(r) {
  if (!r) return '';
  if (r.status === 'done') return r.over > 0 ? `Hoàn thành chỉ tiêu, vượt ${r.over}. Làm tốt lắm!` : 'Hoàn thành chỉ tiêu. Làm tốt lắm!';
  if (r.status === 'ahead') return `Vượt ${r.todayExtra}, ngày mai nhẹ hơn (còn ${r.tomorrowNeed}).`;
  if (r.status === 'behind') return `Ngày mai cần ${r.tomorrowNeed} để bù.`;
  if (r.status === 'overdue') return `Đã hết ngày làm việc, còn thiếu ${r.missing}.`;
  return r.todayRemaining > 0 ? `Hôm nay còn ${r.todayRemaining} nữa là đạt chỉ tiêu ngày.` : 'Đạt chỉ tiêu hôm nay, giữ nhịp nhé!';
}
