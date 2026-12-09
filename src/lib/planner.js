// YÊU CẦU (KPI2): lõi chia chỉ tiêu theo ngày làm việc, hàm thuần không phụ thuộc React/Supabase. KPI2-MARK:10
const DAY_MS = 86400000;

function toInt(v) {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function parseYmd(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
  return d;
}

export function formatYmd(d) {
  return d.toISOString().slice(0, 10);
}

export function addDays(s, n) {
  const d = parseYmd(s);
  return d ? formatYmd(new Date(d.getTime() + n * DAY_MS)) : null;
}

// Ngày đầu tuần (thứ Hai) của một ngày YYYY-MM-DD
export function weekStart(s) {
  const d = parseYmd(s);
  if (!d) return null;
  return addDays(s, -((d.getUTCDay() + 6) % 7));
}

// Chia đều total cho n ngày: base = floor(total/n), phần dư cộng 1 cho các ngày ĐẦU
export function splitEven(total, n) {
  const t = toInt(total);
  const k = toInt(n);
  if (k === 0) return [];
  const base = Math.floor(t / k);
  const extra = t % k;
  const out = [];
  for (let i = 0; i < k; i++) out.push(base + (i < extra ? 1 : 0));
  return out;
}

// Danh sách ngày làm việc trong [start, end]. opts: { saturday, weekdays, holidays }
// weekdays (nếu có) ghi đè hoàn toàn: mảng số 0..6 (0 = Chủ nhật).
export function workdaysBetween(start, end, opts) {
  const o = opts || {};
  const s = parseYmd(start);
  const e = parseYmd(end);
  if (!s || !e || s.getTime() > e.getTime()) return [];
  const wd = Array.isArray(o.weekdays) ? o.weekdays : (o.saturday ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5]);
  const allowed = new Set(wd);
  const off = new Set(Array.isArray(o.holidays) ? o.holidays : []);
  const out = [];
  let cur = s.getTime();
  let guard = 0;
  while (cur <= e.getTime() && guard < 3700) {
    const d = new Date(cur);
    const ymd = formatYmd(d);
    if (allowed.has(d.getUTCDay()) && !off.has(ymd)) out.push(ymd);
    cur += DAY_MS;
    guard++;
  }
  return out;
}

// Vào: { target, workDays, doneBefore, doneToday, today?, dayEnded? }
// doneToday = null/undefined nghĩa là "chưa báo cáo hôm nay" (hiện kế hoạch gốc);
// doneToday = số (kể cả 0) nghĩa là đã báo cáo: các ngày còn lại chia lại từ phần còn lại.
export function distributeQuota(input) {
  const inp = input || {};
  const target = toInt(inp.target);
  const doneBefore = toInt(inp.doneBefore);
  const reported = inp.doneToday !== null && inp.doneToday !== undefined;
  const doneToday = reported ? toInt(inp.doneToday) : 0;
  const dayEnded = !!inp.dayEnded;

  const all = [...new Set((Array.isArray(inp.workDays) ? inp.workDays : []).filter((d) => parseYmd(d)))].sort();
  const today = inp.today && parseYmd(inp.today) ? inp.today : (all[0] || null);
  const days = today ? all.filter((d) => d >= today) : [];
  const todayIsWork = days.length > 0 && days[0] === today;
  const future = todayIsWork ? days.slice(1) : days;

  const remainingStart = target - doneBefore;
  const rawRemaining = target - doneBefore - doneToday;
  const remaining = Math.max(0, rawRemaining);
  const over = Math.max(0, -rawRemaining);

  const todayNeed = todayIsWork ? (splitEven(Math.max(0, remainingStart), days.length)[0] || 0) : 0;
  const contributed = todayIsWork ? (reported ? doneToday : todayNeed) : doneToday;
  const futureRemaining = Math.max(0, remainingStart - contributed);
  const futurePlan = splitEven(futureRemaining, future.length);

  // YÊU CẦU (KPI2): lịch từng ngày {date, qty}; chưa báo cáo hôm nay thì chia đều từ đầu ngày nên tổng đúng chỉ tiêu. KPI2-MARK:10
  const reportedNew = inp.todayReported === undefined || inp.todayReported === null ? doneToday > 0 : !!inp.todayReported;
  let schedule = [];
  if (todayIsWork && reportedNew) {
    const rest = splitEven(Math.max(0, remainingStart - doneToday), future.length);
    schedule = [{ date: today, qty: doneToday, isToday: true }, ...future.map((d, i) => ({ date: d, qty: rest[i], isToday: false }))];
  } else if (todayIsWork) {
    const whole = splitEven(Math.max(0, remainingStart), days.length);
    schedule = days.map((d, i) => ({ date: d, qty: whole[i], isToday: i === 0 }));
  } else {
    schedule = future.map((d, i) => ({ date: d, qty: futurePlan[i], isToday: false }));
  }

  const rows = [];
  if (todayIsWork) rows.push({ date: today, planned: todayNeed, done: doneToday, isToday: true, week: weekStart(today) });
  future.forEach((d, i) => rows.push({ date: d, planned: futurePlan[i], done: 0, isToday: false, week: weekStart(d) }));

  const wmap = new Map();
  rows.forEach((r) => {
    if (!wmap.has(r.week)) wmap.set(r.week, { weekStart: r.week, weekEnd: addDays(r.week, 6), days: 0, planned: 0, done: 0 });
    const w = wmap.get(r.week);
    w.days += 1;
    w.planned += r.planned;
    w.done += r.done;
  });
  const weeks = [...wmap.values()].sort((a, b) => (a.weekStart < b.weekStart ? -1 : 1));

  let status = 'on_track';
  let shortfall = 0;
  if (rawRemaining <= 0) {
    status = 'done';
  } else if (days.length === 0 || (todayIsWork && future.length === 0 && dayEnded)) {
    status = 'overdue';
    shortfall = remaining;
  } else if (todayIsWork && reported && doneToday > todayNeed) {
    status = 'ahead';
  } else if (todayIsWork && dayEnded && doneToday < todayNeed) {
    status = 'behind';
  }

  const result = {
    target, doneBefore, doneToday, dayEnded,
    remainingStart: Math.max(0, remainingStart),
    remaining, over, shortfall,
    workDaysLeft: days.length,
    todayNeed,
    todayDone: doneToday,
    todayLeft: Math.max(0, todayNeed - doneToday),
    nextDayNeed: future.length ? futurePlan[0] : 0,
    days: rows, weeks, status,
    schedule, todayReported: reportedNew,
  };
  result.message = encourage(result);
  return result;
}

// Kế hoạch tuần: tuần này làm với N đối tượng thì chỉ tiêu tuần = N, cùng thuật toán.
// YÊU CẦU (KPI2): kế hoạch tuần nhận thêm count và weekOf (tự lấy ngày làm việc Thứ Hai đến Chủ nhật, bỏ ngày nghỉ). KPI2-MARK:10
export function distributeWeek(input) {
  const i = input || {};
  const target = i.target !== undefined ? i.target : (i.objects !== undefined ? i.objects : i.count);
  let workDays = i.workDays;
  if (!Array.isArray(workDays) && i.weekOf) {
    const ws = weekStart(i.weekOf);
    workDays = ws ? workdaysBetween(ws, addDays(ws, 6), { saturday: i.saturday, weekdays: i.weekdays, holidays: i.holidays }) : [];
  }
  return distributeQuota({ ...i, target, workDays });
}

// Câu thông báo thân thiện (tiếng Việt, từ ngữ hành chính trung tính)
export function encourage(r) {
  if (!r) return '';
  if (r.status === 'overdue') return 'Đã quá hạn, còn thiếu ' + r.shortfall + '. Hãy ưu tiên hoàn tất phần còn lại.';
  if (r.status === 'done') return r.over > 0 ? 'Hoàn thành chỉ tiêu, vượt ' + r.over + '. Làm tốt lắm!' : 'Hoàn thành chỉ tiêu. Làm tốt lắm!';
  if (r.todayNeed > 0 && r.todayDone > r.todayNeed) {
    return 'Vượt ' + (r.todayDone - r.todayNeed) + (r.nextDayNeed < r.todayNeed ? ', ngày mai nhẹ hơn.' : '.');
  }
  if (r.todayNeed > 0 && r.todayDone >= r.todayNeed) return 'Đủ chỉ tiêu hôm nay. Giữ vững nhịp độ!';
  if (r.todayNeed > 0 && r.dayEnded) return 'Ngày mai cần ' + r.nextDayNeed + ' để bù.';
  if (r.todayNeed > 0) return 'Hôm nay còn ' + r.todayLeft + ' nữa là đủ chỉ tiêu.';
  return 'Hôm nay không có chỉ tiêu. Ngày làm việc kế tiếp cần ' + r.nextDayNeed + '.';
}

// YÊU CẦU (KPI2): tên gọi khác của workdaysBetween và weekStart cho nơi đang gọi; buildMessage dựa trên todayReported. KPI2-MARK:10
export function listWorkDays(start, end, opts) {
  return workdaysBetween(start, end, opts);
}

export function weekStartOf(s) {
  return weekStart(s);
}

export function buildMessage(r) {
  if (!r) return '';
  if (r.status === 'overdue') return 'Đã quá hạn, còn thiếu ' + r.shortfall + '. Hãy ưu tiên hoàn tất phần còn lại.';
  if (r.status === 'done') return r.over > 0 ? 'Đã hoàn thành chỉ tiêu, vượt ' + r.over + '. Làm tốt lắm!' : 'Đã hoàn thành chỉ tiêu. Làm tốt lắm!';
  if (!(r.todayNeed > 0)) return 'Hôm nay không có chỉ tiêu. Ngày làm việc kế tiếp cần ' + r.nextDayNeed + '.';
  if (!r.todayReported) return 'Hôm nay cần ' + r.todayNeed + '.';
  if (r.todayDone > r.todayNeed) return 'Vượt ' + (r.todayDone - r.todayNeed) + ', ngày mai nhẹ hơn.';
  if (r.todayDone === r.todayNeed) return 'Đủ chỉ tiêu hôm nay. Giữ vững nhịp độ!';
  return 'Ngày mai cần ' + r.nextDayNeed + ' để bù.';
}
