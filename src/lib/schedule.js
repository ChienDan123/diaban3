// YÊU CẦU (NC): lõi chia tiến độ theo ngày làm việc, hàm thuần, ngày dạng 'YYYY-MM-DD' NC-MARK:1
const DAY_MS = 86400000;
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const MAX_SPAN = 3660;

export const DEFAULT_WORKDAYS = [1, 2, 3, 4, 5];

export function fromDayNumber(n) {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

export function toDayNumber(text) {
  const raw = String(text === undefined || text === null ? '' : text);
  const m = ISO.exec(raw);
  if (!m) throw new Error('Ngày không hợp lệ.');
  const n = Math.round(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY_MS);
  if (fromDayNumber(n) !== raw) throw new Error('Ngày không hợp lệ.');
  return n;
}

/** Thứ theo ISO: 1 = Thứ Hai ... 7 = Chủ Nhật. */
export function weekdayOf(dayNumber) {
  return ((((dayNumber % 7) + 7) % 7) + 3) % 7 + 1;
}

/** Chia qty thành count phần nguyên, hai phần bất kỳ chênh nhau tối đa 1, phần dư dồn cho các ngày đầu. */
export function distribute(qty, count) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if (n === 0) return [];
  const q = Math.max(0, Math.floor(Number(qty) || 0));
  const base = Math.floor(q / n);
  const extra = q % n;
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0));
}

function workdayNumbers(from, to, workdays, holidays) {
  const a = toDayNumber(from);
  const b = toDayNumber(to);
  if (b - a > MAX_SPAN) throw new Error('Khoảng ngày quá dài.');
  const days = new Set((Array.isArray(workdays) ? workdays : DEFAULT_WORKDAYS).map(Number));
  const off = new Set((Array.isArray(holidays) ? holidays : []).map(toDayNumber));
  const out = [];
  for (let n = a; n <= b; n++) {
    if (days.has(weekdayOf(n)) && !off.has(n)) out.push(n);
  }
  return out;
}

/** Danh sách ngày làm việc (chuỗi) trong [from, to]. */
export function listWorkdays(from, to, workdays = DEFAULT_WORKDAYS, holidays = []) {
  return workdayNumbers(from, to, workdays, holidays).map(fromDayNumber);
}

// Tổng đã làm lý tưởng sau k ngày đầu khi chia đều total cho count ngày (ngày đầu nhận phần dư).
function expectedAfter(total, count, k) {
  if (count <= 0) return 0;
  const base = Math.floor(total / count);
  const extra = total % count;
  return base * k + Math.min(k, extra);
}

/**
 * Chia tiến độ theo ngày. Mỗi ngày tính lại: (chỉ tiêu - tổng đã làm đến hết hôm qua) / số ngày làm việc còn lại (tính cả hôm nay).
 * remainingQty = phần còn lại tính đến đầu hôm nay; khi remainingWorkdays > 0, tổng dailyPlan đúng bằng remainingQty.
 * Khi remainingWorkdays = 0 thì dailyPlan rỗng và phần thiếu nằm ở shortQty.
 * leftQty = phần còn lại tính cả số đã làm trong hôm nay.
 * @param {{total:number, doneByDate?:Object<string,number>, startDate:string, deadline:string, today:string, workdays?:number[], holidays?:string[]}} p
 */
export function buildSchedule({ total, doneByDate = {}, startDate, deadline, today, workdays = DEFAULT_WORKDAYS, holidays = [] }) {
  const target = Math.max(0, Math.floor(Number(total) || 0));
  const now = toDayNumber(today);
  const all = workdayNumbers(startDate, deadline, workdays, holidays);

  let doneBefore = 0;
  let doneToday = 0;
  for (const [date, qty] of Object.entries(doneByDate || {})) {
    const n = toDayNumber(date);
    const v = Math.max(0, Math.floor(Number(qty) || 0));
    if (n < now) doneBefore += v;
    else if (n === now) doneToday += v;
  }

  const remainingQty = Math.max(0, target - doneBefore);
  const left = all.filter((n) => n >= now);
  const plan = distribute(remainingQty, left.length);
  const dailyPlan = left.map((n, i) => ({ date: fromDayNumber(n), qty: plan[i] }));

  const weeks = new Map();
  left.forEach((n, i) => {
    const monday = n - (weekdayOf(n) - 1);
    if (!weeks.has(monday)) weeks.set(monday, { qty: 0, days: 0 });
    const w = weeks.get(monday);
    w.qty += plan[i];
    w.days += 1;
  });
  const weeklyPlan = [...weeks].map(([monday, w]) => ({
    weekStart: fromDayNumber(monday),
    weekEnd: fromDayNumber(monday + 6),
    qty: w.qty,
    days: w.days
  }));

  const doneAll = doneBefore + doneToday;
  const leftQty = Math.max(0, target - doneAll);
  const overQty = Math.max(0, doneAll - target);
  const todayTarget = left.length && left[0] === now ? plan[0] : 0;

  let status;
  if (doneAll >= target) status = 'done';
  else if (left.length === 0) status = 'overdue';
  else {
    const expected = expectedAfter(target, all.length, all.filter((n) => n < now).length);
    status = doneBefore > expected ? 'ahead' : doneBefore < expected ? 'behind' : 'on_track';
  }

  return {
    remainingQty,
    remainingWorkdays: left.length,
    todayTarget,
    todayDone: doneToday,
    todayRemaining: Math.max(0, todayTarget - doneToday),
    leftQty,
    shortQty: left.length === 0 ? leftQty : 0,
    doneTotal: doneAll,
    dailyPlan,
    weeklyPlan,
    status,
    overQty
  };
}
