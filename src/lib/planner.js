// YÊU CẦU (KPI2): lõi chia chỉ tiêu, hàm thuần, không phụ thuộc React/Supabase. KPI2-MARK:10
// Ngày dùng chuỗi 'YYYY-MM-DD' (tính theo UTC) để không lệch múi giờ.

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

function isIso(s) {
  return typeof s === 'string' && ISO_RE.test(s);
}

function toInt(n) {
  const x = Math.floor(Number(n));
  return Number.isFinite(x) && x > 0 ? x : 0;
}

function parseIso(s) {
  const p = s.split('-').map(Number);
  return new Date(Date.UTC(p[0], p[1] - 1, p[2]));
}

function formatIso(dt) {
  return dt.toISOString().slice(0, 10);
}

function uniqueSortedIso(list) {
  return Array.from(new Set(Array.isArray(list) ? list : [])).filter(isIso).sort();
}

export function addDays(iso, n) {
  const dt = parseIso(iso);
  dt.setUTCDate(dt.getUTCDate() + n);
  return formatIso(dt);
}

export function weekdayOf(iso) {
  return parseIso(iso).getUTCDay();
}

export function mondayOf(iso) {
  return addDays(iso, -((weekdayOf(iso) + 6) % 7));
}

// Chia total thành n phần nguyên; phần dư cộng 1 cho các phần ĐẦU.
export function spread(total, n) {
  const count = toInt(n);
  if (count <= 0) return [];
  const t = toInt(total);
  const base = Math.floor(t / count);
  const extra = t % count;
  const out = [];
  for (let i = 0; i < count; i++) out.push(i < extra ? base + 1 : base);
  return out;
}

// Danh sách ngày làm việc từ fromIso đến toIso (gồm cả hai đầu).
// opts.workWeekdays: mảng thứ (0=Chủ nhật..6=Thứ Bảy), mặc định [1..5]; opts.holidays: mảng ngày nghỉ.
export function getWorkDays(fromIso, toIso, opts) {
  const o = opts || {};
  if (!isIso(fromIso) || !isIso(toIso) || fromIso > toIso) return [];
  const weekdays = new Set(
    Array.isArray(o.workWeekdays) && o.workWeekdays.length ? o.workWeekdays : [1, 2, 3, 4, 5]
  );
  const off = new Set(Array.isArray(o.holidays) ? o.holidays : []);
  const out = [];
  let cur = fromIso;
  for (let i = 0; i < 3700 && cur <= toIso; i++) {
    if (weekdays.has(weekdayOf(cur)) && !off.has(cur)) out.push(cur);
    cur = addDays(cur, 1);
  }
  return out;
}

// Các ngày làm việc còn lại trong tuần (thứ Hai–Chủ nhật) chứa todayIso, tính từ todayIso.
export function remainingWeekDays(todayIso, opts) {
  if (!isIso(todayIso)) return [];
  return getWorkDays(todayIso, addDays(mondayOf(todayIso), 6), opts);
}

function groupWeeks(rows) {
  const map = new Map();
  rows.forEach((r) => {
    const ws = mondayOf(r.date);
    if (!map.has(ws)) map.set(ws, { weekStart: ws, weekEnd: addDays(ws, 6), plan: 0, days: 0 });
    const w = map.get(ws);
    w.plan += r.plan;
    w.days += 1;
  });
  return Array.from(map.values());
}

// Vào: { target, workDays, today, doneBefore, doneToday, dueDate? }
//  - workDays: các ngày làm việc từ hôm nay đến hạn cuối
//  - doneBefore: tổng đã làm tới hết ngày hôm trước
//  - doneToday: số đã báo hôm nay; null/undefined nếu chưa có báo cáo (số 0 tính là đã báo)
// Ra: remaining, workDaysLeft, todayNeed, todayDone, todayLeft, nextDayNeed, shortfall, surplus,
//     status ('on_track'|'ahead'|'behind'|'overdue'|'done'), days, upcoming, weeks, reported.
export function distributeQuota(input) {
  const o = input || {};
  const target = toInt(o.target);
  const doneBefore = toInt(o.doneBefore);
  const reported = o.doneToday !== null && o.doneToday !== undefined && o.doneToday !== '';
  const doneToday = reported ? toInt(o.doneToday) : 0;
  const list = uniqueSortedIso(o.workDays);
  const today = isIso(o.today) ? o.today : (list[0] || null);
  const due = isIso(o.dueDate) ? o.dueDate : null;

  let days = today ? list.filter((d) => d >= today) : list.slice();
  if (due) days = days.filter((d) => d <= due);
  const pastDue = !!(due && today && today > due);
  const todayIsWork = !!today && days[0] === today;

  const remainingBefore = Math.max(0, target - doneBefore);
  const total = doneBefore + doneToday;
  const remaining = Math.max(0, target - total);
  const surplus = Math.max(0, total - target);

  // Kế hoạch hôm nay tính như chưa có báo cáo: chia phần còn lại (trước hôm nay) cho mọi ngày còn lại, gồm hôm nay.
  const alloc0 = spread(remainingBefore, days.length);
  const todayNeed = todayIsWork ? alloc0[0] : 0;

  let rows;
  let upcoming;
  if (!reported) {
    rows = days.map((d, i) => ({ date: d, plan: alloc0[i], isToday: d === today, done: null }));
    upcoming = rows.filter((r) => !r.isToday);
  } else {
    // Đã báo cáo hôm nay: chia lại phần còn lại cho các ngày SAU hôm nay.
    const future = days.filter((d) => d !== today);
    const allocF = spread(remaining, future.length);
    upcoming = future.map((d, i) => ({ date: d, plan: allocF[i], isToday: false, done: null }));
    const showToday = !!today && (todayIsWork || doneToday > 0);
    rows = showToday
      ? [{ date: today, plan: todayNeed, isToday: true, done: doneToday }].concat(upcoming)
      : upcoming;
  }

  const workDaysLeft = reported ? upcoming.length : days.length;
  const todayLeft = Math.max(0, todayNeed - doneToday);
  const nextDayNeed = upcoming.length ? upcoming[0].plan : 0;

  let status;
  if (remaining <= 0) status = 'done';
  else if (pastDue || workDaysLeft === 0) status = 'overdue';
  else if (reported && doneToday > todayNeed) status = 'ahead';
  else if (reported && doneToday < todayNeed) status = 'behind';
  else status = 'on_track';

  return {
    target,
    remaining,
    remainingBeforeToday: remainingBefore,
    surplus,
    workDaysLeft,
    todayNeed,
    todayDone: doneToday,
    todayLeft,
    nextDayNeed,
    shortfall: status === 'overdue' ? remaining : 0,
    status,
    reported,
    days: rows,
    upcoming,
    weeks: groupWeeks(rows)
  };
}

// Câu thông báo thân thiện theo kết quả của distributeQuota.
export function encouragement(r) {
  if (!r) return { tone: 'neutral', text: '' };
  if (r.status === 'done') {
    return r.surplus > 0
      ? { tone: 'success', text: 'Hoàn thành chỉ tiêu, vượt ' + r.surplus + '. Xuất sắc!' }
      : { tone: 'success', text: 'Hoàn thành chỉ tiêu. Làm tốt lắm!' };
  }
  if (r.status === 'overdue') {
    return { tone: 'danger', text: 'Còn thiếu ' + r.shortfall + ' so với chỉ tiêu.' };
  }
  if (r.status === 'ahead') {
    return {
      tone: 'success',
      text: 'Vượt ' + (r.todayDone - r.todayNeed) + ' so với hôm nay, ngày mai nhẹ hơn (cần ' + r.nextDayNeed + ').'
    };
  }
  if (r.status === 'behind') {
    return { tone: 'warning', text: 'Ngày mai cần ' + r.nextDayNeed + ' để bù.' };
  }
  return r.reported
    ? { tone: 'info', text: 'Đúng chỉ tiêu hôm nay. Giữ vững nhịp!' }
    : { tone: 'info', text: 'Hôm nay cần ' + r.todayNeed + '. Cố lên!' };
}
