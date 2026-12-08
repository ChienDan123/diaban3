// YÊU CẦU (KPI): tính các ngày sinh đầu việc lặp lại từ recurrence jsonb KPI-MARK:50
// Hàm thuần, không phụ thuộc React/Supabase, chạy được bằng node.

/**
 * @typedef {Object} Recurrence
 * @property {'daily'|'weekly'|'monthly'} freq
 * @property {number} [interval] mặc định 1
 * @property {number[]} [weekdays] 1 = Thứ Hai ... 7 = Chủ Nhật (theo ISO)
 * @property {number} [day_of_month]
 */

const pad = (n) => String(n).padStart(2, '0');
const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseIso = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
};
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Thứ theo ISO: 1 = Thứ Hai ... 7 = Chủ Nhật. */
export function isoWeekday(date) {
  const d = date.getDay();
  return d === 0 ? 7 : d;
}

/** Số ngày trong tháng. */
export function daysInMonth(year, month1) {
  return new Date(year, month1, 0).getDate();
}

/**
 * Chuẩn hóa recurrence, trả về object an toàn.
 * @param {Recurrence} rec
 */
export function normalizeRecurrence(rec) {
  const r = rec || {};
  const freq = ['daily', 'weekly', 'monthly'].includes(r.freq) ? r.freq : 'monthly';
  const interval = Math.max(1, Math.min(12, Math.floor(Number(r.interval) || 1)));
  const weekdays = Array.isArray(r.weekdays)
    ? [...new Set(r.weekdays.map(Number).filter((n) => n >= 1 && n <= 7))].sort((a, b) => a - b)
    : [];
  const dayOfMonth = Math.max(1, Math.min(31, Math.floor(Number(r.day_of_month) || 1)));
  return { freq, interval, weekdays, day_of_month: dayOfMonth };
}

/** Mô tả ngắn bằng tiếng Việt cho giao diện. */
export function describeRecurrence(rec) {
  const r = normalizeRecurrence(rec);
  const thu = ['', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'];
  if (r.freq === 'daily') {
    return r.interval === 1 ? 'Hằng ngày' : `Mỗi ${r.interval} ngày`;
  }
  if (r.freq === 'weekly') {
    const ds = r.weekdays.length ? r.weekdays.map((n) => thu[n]).join(', ') : 'chưa chọn thứ';
    return r.interval === 1 ? `Hằng tuần: ${ds}` : `Mỗi ${r.interval} tuần: ${ds}`;
  }
  return r.interval === 1 ? `Hằng tháng ngày ${r.day_of_month}` : `Mỗi ${r.interval} tháng ngày ${r.day_of_month}`;
}

/**
 * Sinh danh sách ngày (YYYY-MM-DD) trong khoảng [fromIso, toIso] theo quy tắc lặp.
 * Không sinh quá 400 ngày để tránh treo trình duyệt.
 * @param {Recurrence} rec
 * @param {string} fromIso
 * @param {string} toIso
 * @returns {string[]}
 */
export function occurrencesBetween(rec, fromIso, toIso) {
  const r = normalizeRecurrence(rec);
  const from = parseIso(fromIso);
  const to = parseIso(toIso);
  if (!from || !to || from > to) return [];
  const out = [];
  let guard = 0;
  if (r.freq === 'daily') {
    for (let d = from; d <= to && guard < 400; d = addDays(d, r.interval), guard++) out.push(isoOf(d));
    return out;
  }
  if (r.freq === 'weekly') {
    const days = r.weekdays.length ? r.weekdays : [isoWeekday(from)];
    // Mốc tuần: lùi về Thứ Hai của tuần chứa "from".
    const start = addDays(from, -(isoWeekday(from) - 1));
    for (let w = start; w <= to && guard < 400; w = addDays(w, 7 * r.interval), guard++) {
      for (const wd of days) {
        const d = addDays(w, wd - 1);
        if (d >= from && d <= to) out.push(isoOf(d));
      }
    }
    return out.sort();
  }
  // monthly
  const total =
    (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
  for (let k = 0; k <= total && k < 400; k += r.interval) {
    const y = from.getFullYear();
    const m = from.getMonth() + k;
    const year = y + Math.floor(m / 12);
    const month1 = (m % 12) + 1;
    const day = Math.min(r.day_of_month, daysInMonth(year, month1));
    const d = new Date(year, month1 - 1, day);
    if (d >= from && d <= to) out.push(isoOf(d));
  }
  return out;
}
