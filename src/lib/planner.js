// YÊU CẦU (KPI2): lõi chia chỉ tiêu theo ngày làm việc, hàm thuần không phụ thuộc React/Supabase. KPI2-MARK:10
const DAY_MS = 86400000;

function parseISO(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s));
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function toISO(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

function toCount(v) {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

// Chia n cho k ngày: base = floor(n / k), phần dư cộng 1 cho các ngày ĐẦU.
function splitEven(n, k) {
  if (!(k > 0)) return [];
  const total = Math.max(0, Math.floor(n));
  const base = Math.floor(total / k);
  const rest = total % k;
  const out = [];
  for (let i = 0; i < k; i++) out.push(i < rest ? base + 1 : base);
  return out;
}

// Thứ Hai đầu tuần của một ngày (tuần bắt đầu thứ Hai).
export function weekStartOf(iso) {
  const ms = parseISO(iso);
  if (ms === null) return '';
  const dow = new Date(ms).getUTCDay();
  return toISO(ms - ((dow + 6) % 7) * DAY_MS);
}

// Danh sách ngày làm việc trong [startISO, endISO].
// opts.workWeekdays: các thứ làm việc (0 = Chủ nhật ... 6 = thứ Bảy), mặc định [1,2,3,4,5].
// opts.holidays: mảng ngày nghỉ dạng YYYY-MM-DD.
export function listWorkDays(startISO, endISO, opts = {}) {
  const a = parseISO(startISO);
  const b = parseISO(endISO);
  if (a === null || b === null || b < a) return [];
  const weekdays = Array.isArray(opts.workWeekdays) ? opts.workWeekdays : [1, 2, 3, 4, 5];
  const off = new Set(Array.isArray(opts.holidays) ? opts.holidays : []);
  const out = [];
  for (let t = a; t <= b; t += DAY_MS) {
    const iso = toISO(t);
    if (off.has(iso)) continue;
    if (weekdays.includes(new Date(t).getUTCDay())) out.push(iso);
  }
  return out;
}

// input: { target, workDays, today, doneBeforeToday, doneToday, reported, dayClosed }
export function distributeQuota(input = {}) {
  const target = toCount(input.target);
  const doneBefore = toCount(input.doneBeforeToday);
  const doneToday = toCount(input.doneToday);
  const dayClosed = input.dayClosed === true;
  const reported = input.reported === true || doneToday > 0 || dayClosed;

  const valid = [...new Set((Array.isArray(input.workDays) ? input.workDays : []).filter((d) => parseISO(d) !== null))].sort();
  const today = parseISO(input.today) !== null ? String(input.today) : (valid[0] || '');
  const days = valid.filter((d) => d >= today);

  const todayIsWorkDay = days.length > 0 && days[0] === today;
  const futureDays = todayIsWorkDay ? days.slice(1) : days;
  const workDaysLeft = days.length;

  const remainingBefore = Math.max(0, target - doneBefore);
  const remaining = Math.max(0, remainingBefore - doneToday);

  const plan = splitEven(remainingBefore, workDaysLeft);
  const todayNeed = todayIsWorkDay ? plan[0] : 0;
  const futurePlan = (!reported && todayIsWorkDay)
    ? plan.slice(1)
    : splitEven(remaining, futureDays.length);

  const rows = [];
  if (todayIsWorkDay) rows.push({ date: today, planned: todayNeed, done: doneToday, isToday: true });
  futureDays.forEach((d, i) => rows.push({ date: d, planned: futurePlan[i], done: 0, isToday: false }));

  const weekMap = new Map();
  for (const r of rows) {
    const w = weekStartOf(r.date);
    weekMap.set(w, (weekMap.get(w) || 0) + r.planned);
  }
  const weeks = [...weekMap.entries()].map(([weekStart, planned]) => ({ weekStart, planned }));

  const totalDone = doneBefore + doneToday;
  const lastDayClosed = todayIsWorkDay && futureDays.length === 0 && dayClosed;
  let status;
  if (target - totalDone <= 0) status = 'done';
  else if (workDaysLeft === 0 || lastDayClosed) status = 'overdue';
  else if (doneToday > todayNeed) status = 'ahead';
  else if (dayClosed && doneToday < todayNeed) status = 'behind';
  else status = 'on_track';

  return {
    target,
    doneBeforeToday: doneBefore,
    doneToday,
    remainingBeforeToday: remainingBefore,
    remaining,
    workDaysLeft,
    todayNeed,
    todayLeft: Math.max(0, todayNeed - doneToday),
    overToday: Math.max(0, doneToday - todayNeed),
    surplus: Math.max(0, totalDone - target),
    shortfall: status === 'overdue' ? remaining : 0,
    nextDayNeed: futurePlan.length > 0 ? futurePlan[0] : 0,
    days: rows,
    weeks,
    status,
  };
}

// Câu thông báo thân thiện cho thẻ "Hôm nay".
export function friendlyMessage(r) {
  if (!r) return '';
  if (r.status === 'done') {
    return r.surplus > 0 ? `Đã hoàn thành chỉ tiêu, vượt ${r.surplus}. Làm tốt lắm!` : 'Đã hoàn thành chỉ tiêu. Làm tốt lắm!';
  }
  if (r.status === 'overdue') return `Đã đến hạn, còn thiếu ${r.shortfall}.`;
  if (r.status === 'ahead') return `Vượt ${r.overToday} so với kế hoạch hôm nay, ngày mai nhẹ hơn.`;
  if (r.status === 'behind') return `Hôm nay hụt ${r.todayLeft}. Ngày mai cần ${r.nextDayNeed} để bù.`;
  return r.todayLeft > 0 ? `Hôm nay còn ${r.todayLeft}, cố lên!` : 'Đúng tiến độ hôm nay.';
}
