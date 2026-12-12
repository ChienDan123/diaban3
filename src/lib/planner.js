// YÊU CẦU (KPI2): hàm thuần chia chỉ tiêu theo ngày làm việc, không phụ thuộc React/Supabase. KPI2-MARK:10
const DAY_MS = 86400000;

export function parseDate(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function fmtDate(dt) {
  return dt.toISOString().slice(0, 10);
}

// Danh sách ngày làm việc (YYYY-MM-DD) từ start đến end, bỏ ngày nghỉ và các thứ không làm.
// opts.workWeekdays: mặc định [1,2,3,4,5] (thứ Hai–thứ Sáu); thêm 6 nếu làm thứ Bảy.
export function listWorkDays(start, end, opts = {}) {
  const weekdays = opts.workWeekdays || [1, 2, 3, 4, 5];
  const holidays = new Set(opts.holidays || []);
  const out = [];
  if (!start || !end) return out;
  const last = parseDate(end).getTime();
  for (let t = parseDate(start).getTime(); t <= last; t += DAY_MS) {
    const dt = new Date(t);
    const key = fmtDate(dt);
    if (weekdays.includes(dt.getUTCDay()) && !holidays.has(key)) out.push(key);
  }
  return out;
}

// YÊU CẦU (KPI2): cộng hoặc trừ n ngày cho chuỗi YYYY-MM-DD. KPI2-MARK:12
export function addDays(dateStr, n) {
  return fmtDate(new Date(parseDate(dateStr).getTime() + (Number(n) || 0) * DAY_MS));
}

// Chia đều total cho n ngày: base = floor(total/n), phần dư cộng 1 cho các ngày ĐẦU.
export function splitEven(total, n) {
  const days = Math.max(0, Math.floor(Number(n)) || 0);
  if (days === 0) return [];
  const t = Math.max(0, Math.floor(Number(total)) || 0);
  const base = Math.floor(t / days);
  const extra = t % days;
  return Array.from({ length: days }, (_, i) => base + (i < extra ? 1 : 0));
}

// Ngày thứ Hai của tuần chứa dateStr.
export function weekStartOf(dateStr) {
  const dt = parseDate(dateStr);
  const dow = (dt.getUTCDay() + 6) % 7;
  return fmtDate(new Date(dt.getTime() - dow * DAY_MS));
}

// input: { target, workDays[], date?, doneBefore, doneToday, reported? }
//  - workDays: ngày làm việc từ ngày xét đến hạn cuối (đã loại ngày nghỉ).
//  - date hoặc today: ngày xét (mặc định ngày đầu của workDays).
//  - schedule trả về [{ date, qty }]; hôm nay đã báo cáo thì qty là số đã làm.
//  - doneBefore: tổng đã làm tới hết ngày hôm trước; doneToday: đã làm hôm nay.
//  - reported: đã báo cáo/chốt hôm nay (mặc định: doneToday > 0). Nếu true thì hôm nay cố định,
//    các ngày còn lại chia lại từ phần còn lại; nếu false thì chia đều cho cả hôm nay.
export function distributeQuota(input = {}) {
  const target = Math.max(0, Number(input.target) || 0);
  const doneBefore = Math.max(0, Number(input.doneBefore) || 0);
  const doneToday = Math.max(0, Number(input.doneToday) || 0);
  const all = (Array.isArray(input.workDays) ? [...input.workDays] : []).sort();
  const date = input.date || input.today || all[0] || null;
  const days = date ? all.filter((d) => d >= date) : all;
  const todayIsWork = !!date && days.length > 0 && days[0] === date;
  const reported = input.reported === undefined ? doneToday > 0 : !!input.reported;

  const doneTotal = doneBefore + doneToday;
  const remaining = target - doneTotal;
  const over = Math.max(0, -remaining);
  const workDaysLeft = days.length;
  const todayNeed = todayIsWork ? splitEven(target - doneBefore, workDaysLeft)[0] : 0;

  const rows = [];
  let futureCount;
  if (todayIsWork && !reported) {
    const plan = splitEven(target - doneBefore, workDaysLeft);
    days.forEach((d, i) => rows.push({ date: d, planned: plan[i], done: i === 0 ? doneToday : 0, isToday: i === 0 }));
    futureCount = workDaysLeft - 1;
  } else {
    const future = todayIsWork ? days.slice(1) : days;
    const plan = splitEven(remaining, future.length);
    if (todayIsWork) rows.push({ date: days[0], planned: todayNeed, done: doneToday, isToday: true });
    future.forEach((d, i) => rows.push({ date: d, planned: plan[i], done: 0, isToday: false }));
    futureCount = future.length;
  }

  const nextDayNeed = rows.find((r) => !r.isToday)?.planned ?? 0;
  const todayLeft = Math.max(0, todayNeed - doneToday);
  const todayOver = Math.max(0, doneToday - todayNeed);
  const dayOpen = todayIsWork && !reported;

  let status;
  let shortfall = 0;
  if (remaining <= 0) {
    status = 'done';
  } else if (futureCount <= 0 && !dayOpen) {
    status = 'overdue';
    shortfall = remaining;
  } else if (todayIsWork && reported) {
    status = doneToday > todayNeed ? 'ahead' : doneToday < todayNeed ? 'behind' : 'on_track';
  } else {
    status = 'on_track';
  }

  const weekMap = new Map();
  rows.forEach((r) => {
    const k = weekStartOf(r.date);
    const w = weekMap.get(k) || { weekStart: k, planned: 0, done: 0, dayCount: 0 };
    w.planned += r.planned;
    w.done += r.done;
    w.dayCount += 1;
    weekMap.set(k, w);
  });

  return {
    target, doneBefore, doneToday, doneTotal,
    remaining: Math.max(0, remaining), over, shortfall,
    workDaysLeft, todayNeed, todayDone: doneToday, todayLeft, todayOver, nextDayNeed,
    days: rows, weeks: [...weekMap.values()], status,
    schedule: rows.map((r) => ({ date: r.date, qty: r.isToday && reported ? doneToday : r.planned })),
  };
}

// YÊU CẦU (KPI2): chia chỉ tiêu trong một tuần, bỏ ngày nghỉ. Còn ngày để làm bù thì vẫn là đúng tiến độ. KPI2-MARK:12
export function distributeWeek(input = {}) {
  const weekStart = weekStartOf(input.weekOf || input.today);
  const workDays = listWorkDays(weekStart, addDays(weekStart, 6), {
    holidays: input.holidays,
    workWeekdays: input.workWeekdays,
  });
  const r = distributeQuota({
    target: input.count,
    workDays,
    today: input.today || weekStart,
    doneBefore: input.doneBefore,
    doneToday: input.doneToday,
    reported: input.todayReported,
  });
  return { ...r, weekStart, status: r.status === 'behind' ? 'on_track' : r.status };
}

// YÊU CẦU (KPI2): câu nhắc ngắn từ kết quả chia chỉ tiêu. KPI2-MARK:12
export function buildMessage(r) {
  if (!r) return '';
  if (r.status === 'done') {
    return r.over > 0 ? `Đã hoàn thành chỉ tiêu, vượt ${r.over}.` : 'Đã hoàn thành chỉ tiêu.';
  }
  if (r.status === 'overdue') return `Đã hết ngày làm việc, còn thiếu ${r.shortfall}.`;
  if (r.status === 'ahead') return `Hôm nay làm vượt ${r.todayOver}, kế hoạch từ ngày mai nhẹ hơn.`;
  if (r.todayDone > 0 || r.status === 'behind') {
    return `Hôm nay đã làm ${r.todayDone}/${r.todayNeed}. Ngày mai cần ${r.nextDayNeed}.`;
  }
  if (r.todayNeed === 0) return 'Hôm nay không có chỉ tiêu.';
  return `Hôm nay cần ${r.todayNeed}.`;
}
