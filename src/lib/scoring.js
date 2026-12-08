// YÊU CẦU (KPI): lõi chấm điểm hiệu quả, hàm thuần, không phụ thuộc React/Supabase KPI-MARK:10

// YÊU CẦU (KPI2): quyền quản lý lấy từ roles.js, không so sánh vai trò rải rác KPI2-MARK:31
import { isManagerRole } from './roles.js';

export const RATING_EXCELLENT = 'Hoàn thành xuất sắc';
export const RATING_GOOD = 'Hoàn thành tốt';
export const RATING_DONE = 'Hoàn thành';
export const RATING_FAIL = 'Không hoàn thành';

/** Điểm chung tối đa và trọng số KPI trong tổng điểm. */
export const MAX_COMMON_SCORE = 30;
export const KPI_WEIGHT = 0.7;

/**
 * @typedef {Object} TaskLike
 * @property {number} base_points
 * @property {number} planned_qty
 * @property {number} done_qty
 * @property {number} [late_qty]
 * @property {'exceed'|'ok'|null} [quality_level]
 * @property {number} [rework_count]
 * @property {number} [reminder_count]
 * @property {string} [status]
 * @property {string|null} [deleted_at]
 * @property {string} [due_date]
 * @property {string} [completed_at]
 * @property {string} [assignee_id]
 * @property {string} [period_month]
 */

/**
 * @typedef {Object} ScoreOptions
 * @property {'reminder'|'zero'} [lateMode] reminder = tính theo hệ số nhắc (mặc định); zero = việc chậm 0 điểm
 * @property {number} [abcDigits] số chữ số làm tròn của A/B/C trước khi tính KPI (mặc định 3)
 */

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** Làm tròn n chữ số thập phân (có bù sai số dấu phẩy động). */
export function roundTo(x, digits) {
  const v = Number(x);
  if (!Number.isFinite(v)) return 0;
  const f = 10 ** digits;
  return Math.round((v + Number.EPSILON) * f) / f;
}

/** Hệ số tối đa theo số lần phải sửa: 0→1,20; 1→0,75; 2–4→0,50; 5–6→0,25; từ 7→0. */
export function reworkCap(count) {
  const n = Math.floor(num(count));
  if (n === 0) return 1.2;
  if (n === 1) return 0.75;
  if (n <= 4) return 0.5;
  if (n <= 6) return 0.25;
  return 0;
}

/** Hệ số tối đa theo số lần bị nhắc: 0→1,20; 1→0,75; 2→0,50; 3→0,25; từ 4→0. */
export function reminderCap(count) {
  const n = Math.floor(num(count));
  if (n === 0) return 1.2;
  if (n === 1) return 0.75;
  if (n === 2) return 0.5;
  if (n === 3) return 0.25;
  return 0;
}

/** Hệ số chất lượng mỗi đơn vị hoàn thành: min(mức đạt/vượt, trần theo số lần sửa). */
export function qualityCoef(task) {
  const level = task && task.quality_level === 'exceed' ? 1.2 : 1.0;
  return Math.min(level, reworkCap(task && task.rework_count));
}

/** Vượt tiến độ: hoàn thành sớm hơn hạn (so theo ngày) và không phải sửa lần nào. */
export function isAheadOfSchedule(task) {
  if (!task || !task.completed_at || !task.due_date) return false;
  // YÊU CẦU (KPI): so ngày hoàn thành theo giờ máy KPI-MARK:19
  const raw = String(task.completed_at);
  let done = raw.slice(0, 10);
  const at = new Date(raw);
  if (raw.length > 10 && !Number.isNaN(at.getTime())) {
    done = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
  }
  const due = String(task.due_date).slice(0, 10);
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (!iso.test(done) || !iso.test(due)) return false;
  return done < due && num(task.rework_count) === 0;
}

/** Đầu việc có được tính điểm không (không hủy, không nằm trong thùng rác). */
export function countsForScore(task) {
  return !!task && task.status !== 'cancelled' && !task.deleted_at;
}

/**
 * Điểm của một đầu việc.
 * Đơn vị chậm = late_qty (không vượt done_qty); phần còn lại của done_qty là đúng/vượt tiến độ.
 * @param {TaskLike} task
 * @param {ScoreOptions} [opts]
 */
export function taskPoints(task, opts = {}) {
  const base = num(task.base_points);
  const planned = num(task.planned_qty);
  const done = num(task.done_qty);
  const late = Math.min(num(task.late_qty), done);
  const onTime = done - late;
  const capR = reminderCap(task.reminder_count);
  const onTimeCoef = Math.min(isAheadOfSchedule(task) ? 1.2 : 1.0, capR);
  const lateCoef = opts.lateMode === 'zero' ? 0 : Math.min(1.0, capR);
  return {
    assigned: base * planned,
    quantity: base * done,
    quality: base * done * qualityCoef(task),
    progress: base * (onTime * onTimeCoef + late * lateCoef)
  };
}

/**
 * Điểm A, B, C của một tập đầu việc (đã thuộc về một thành viên trong một kỳ).
 * A, B, C được làm tròn abcDigits chữ số (mặc định 3) và dùng đúng giá trị đó để tính KPI.
 * @param {TaskLike[]} tasks
 * @param {ScoreOptions} [opts]
 */
export function computeScores(tasks, opts = {}) {
  const digits = Number.isInteger(opts.abcDigits) ? opts.abcDigits : 3;
  let assigned = 0;
  let quantity = 0;
  let quality = 0;
  let progress = 0;
  for (const t of tasks || []) {
    if (!countsForScore(t)) continue;
    const p = taskPoints(t, opts);
    assigned += p.assigned;
    quantity += p.quantity;
    quality += p.quality;
    progress += p.progress;
  }
  const ratio = (x) => (assigned > 0 ? roundTo(x / assigned, digits) : 0);
  return {
    assigned: roundTo(assigned, 6),
    quantity: roundTo(quantity, 6),
    quality: roundTo(quality, 6),
    progress: roundTo(progress, 6),
    a: ratio(quantity),
    b: ratio(quality),
    c: ratio(progress)
  };
}

// YÊU CẦU (KPI): công thức KPI, tổng điểm, nhóm, xếp loại KPI-MARK:14

/**
 * KPI thành viên = (A+B+C)/3×100; người phụ trách nhóm = (A+B+C+D)/4×100. Làm tròn 2 chữ số.
 * @param {{a:number,b:number,c:number,d?:number,isLeader?:boolean}} p
 */
export function computeKpi({ a, b, c, d = 0, isLeader = false }) {
  const dd = Math.min(1, num(d));
  const sum = num(a) + num(b) + num(c);
  const kpi = isLeader ? ((sum + dd) / 4) * 100 : (sum / 3) * 100;
  return roundTo(kpi, 2);
}

/** Tổng điểm = E + KPI × 0,7 (E mặc định 30, kẹp trong 0..30). */
export function computeTotal(kpi, commonScore) {
  const raw = commonScore === undefined || commonScore === null ? MAX_COMMON_SCORE : num(commonScore);
  const e = Math.min(MAX_COMMON_SCORE, raw);
  return roundTo(e + num(kpi) * KPI_WEIGHT, 2);
}

/** Nhóm theo KPI: 70–100 Nhóm 1; 50 đến dưới 70 Nhóm 2; dưới 50 Nhóm 3. */
export function groupOfKpi(kpi) {
  const k = Number(kpi);
  if (k >= 70) return 1;
  if (k >= 50) return 2;
  return 3;
}

export const groupLabel = (no) => `Nhóm ${no}`;

/** Xếp loại theo tổng điểm: từ 90 xuất sắc; 70–<90 tốt; 50–<70 hoàn thành; <50 không hoàn thành. */
export function ratingOfTotal(total) {
  const t = Number(total);
  if (t >= 90) return RATING_EXCELLENT;
  if (t >= 70) return RATING_GOOD;
  if (t >= 50) return RATING_DONE;
  return RATING_FAIL;
}

/** Nhãn nhóm điểm của mục danh mục: 1–49 Nhóm 1; 50–69 Nhóm 2; 70–100 Nhóm 3. */
export function catalogGroup(basePoints) {
  const p = Number(basePoints);
  if (p >= 70) return 'Nhóm 3';
  if (p >= 50) return 'Nhóm 2';
  return 'Nhóm 1';
}

/** D = tỷ lệ thành viên có xếp loại từ "Hoàn thành" trở lên (tham số: danh sách tổng điểm). */
export function computeD(totals) {
  const list = (totals || []).filter((x) => Number.isFinite(Number(x)));
  if (list.length === 0) return 0;
  const passed = list.filter((x) => ratingOfTotal(x) !== RATING_FAIL).length;
  return roundTo(passed / list.length, 4);
}

/** Trung bình các số (KPI nhóm, điểm quý, điểm năm). Danh sách rỗng trả 0. */
export function averageOf(values) {
  const list = (values || []).map(Number).filter((x) => Number.isFinite(x));
  if (list.length === 0) return 0;
  return roundTo(list.reduce((s, x) => s + x, 0) / list.length, 2);
}
export const averageMonths = averageOf;

/** KPI người đứng đầu không được vượt KPI của nhóm; nếu vượt thì cảnh báo (không tự sửa số). */
export function checkLeaderKpi(leaderKpi, groupKpi) {
  const ok = !(Number(leaderKpi) > Number(groupKpi));
  return {
    ok,
    message: ok ? '' : 'KPI của người phụ trách đang cao hơn KPI của nhóm. Vui lòng rà soát lại.'
  };
}

/** Lọc đầu việc của một thành viên trong một kỳ ("YYYY-MM"), bỏ việc đã hủy hoặc đã xóa. */
export function selectTasks(tasks, { memberId, periodMonth } = {}) {
  return (tasks || []).filter((t) => {
    if (!countsForScore(t)) return false;
    if (memberId && t.assignee_id !== memberId) return false;
    if (periodMonth && String(t.period_month || '').slice(0, 7) !== String(periodMonth).slice(0, 7)) {
      return false;
    }
    return true;
  });
}

/**
 * Tính trọn bộ điểm của một thành viên trong một kỳ.
 * @param {TaskLike[]} tasks
 * @param {ScoreOptions & {memberId?:string, periodMonth?:string, isLeader?:boolean, d?:number, commonScore?:number}} [opts]
 */
export function computeMember(tasks, opts = {}) {
  const picked = selectTasks(tasks, opts);
  const s = computeScores(picked, opts);
  const d = opts.isLeader ? Math.min(1, num(opts.d)) : 0;
  const kpi = computeKpi({ a: s.a, b: s.b, c: s.c, d, isLeader: !!opts.isLeader });
  const commonScore =
    opts.commonScore === undefined || opts.commonScore === null
      ? MAX_COMMON_SCORE
      : Math.min(MAX_COMMON_SCORE, num(opts.commonScore));
  const total = computeTotal(kpi, commonScore);
  return {
    ...s,
    d,
    kpi,
    common_score: commonScore,
    total,
    group_no: groupOfKpi(kpi),
    rating: ratingOfTotal(total)
  };
}

// YÊU CẦU (KPI): tính D và cảnh báo KPI người phụ trách KPI-MARK:73
export function computeTeam(members, tasks, { periodMonth, scores = [], lateMode } = {}) {
  const one = (m, isLeader, d) => {
    const stored = scores.find((s) => s.member_id === m.id);
    return {
      member: m,
      stored,
      tasks: (tasks || []).filter((t) => t.assignee_id === m.id),
      computed: computeMember(tasks, { memberId: m.id, periodMonth, isLeader, d, lateMode, commonScore: stored?.common_score }),
      warning: ''
    };
  };
  // YÊU CẦU (KPI2): Tổ trưởng, Tổ phó tính như người quản lý KPI2-MARK:32
  const staff = (members || []).filter((m) => !isManagerRole(m)).map((m) => one(m, false, 0));
  const d = computeD(staff.map((r) => r.computed.total));
  const groupKpi = averageOf(staff.map((r) => r.computed.kpi));
  // YÊU CẦU (KPI2): cùng danh sách vai trò quản lý với bước trên KPI2-MARK:33
  const leaders = (members || []).filter((m) => isManagerRole(m)).map((m) => {
    const row = one(m, true, d);
    if (staff.length) row.warning = checkLeaderKpi(row.computed.kpi, groupKpi).message;
    return row;
  });
  return [...leaders, ...staff];
}

/** Hiển thị kiểu Việt Nam (dấu phẩy): tổng/KPI 2 chữ số. */
export function fmt2(x) {
  return roundTo(x, 2).toFixed(2).replace('.', ',');
}

/** Hiển thị A/B/C 4 chữ số. */
export function fmt4(x) {
  return Number(x || 0).toFixed(4).replace('.', ',');
}
