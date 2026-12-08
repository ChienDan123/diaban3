// YÊU CẦU (KPI): xuất bảng điểm ra tệp Excel và dựng bảng in A4 ngang KPI-MARK:70
// Tách phần dựng dữ liệu thuần khỏi thư viện để kiểm được bằng node.

export const PRINT_COLUMNS = [
  'STT',
  'Nội dung',
  'Sản phẩm',
  'Điểm một sản phẩm',
  'Số lượng',
  'Tổng điểm giao',
  'Số lượng hoàn thành',
  'Điểm số lượng',
  'Đảm bảo/vượt mức',
  'Còn thiếu sót, phải sửa',
  'Điểm chất lượng',
  'Đảm bảo/vượt tiến độ',
  'Chậm, phải nhắc',
  'Điểm tiến độ',
  'Ghi chú'
];

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/**
 * Dựng ma trận dòng cho bảng in từ danh sách đầu việc của MỘT người trong MỘT kỳ.
 * Không phụ thuộc React, dùng thẳng công thức trong scoring.js qua tham số đã tính.
 * @param {Array} tasks
 * @param {{pointsOf:(t:any)=>{assigned:number,quantity:number,quality:number,progress:number}}} helpers
 */
export function buildPrintRows(tasks, helpers) {
  const rows = (tasks || [])
    .filter((t) => t.status !== 'cancelled' && !t.deleted_at)
    .map((t, i) => {
      const p = helpers.pointsOf(t);
      return [
        i + 1,
        t.title || '',
        t.product_label || '',
        num(t.base_points),
        num(t.planned_qty),
        p.assigned,
        num(t.done_qty),
        p.quantity,
        t.quality_level === 'exceed' ? 'Vượt mức' : 'Đảm bảo',
        num(t.rework_count),
        p.quality,
        // YÊU CẦU (KPI): số lượng đúng tiến độ, số chậm và số lần nhắc KPI-MARK:70
        num(t.done_qty) - Math.min(num(t.late_qty), num(t.done_qty)),
        `Chậm ${Math.min(num(t.late_qty), num(t.done_qty))}; nhắc ${num(t.reminder_count)}`,
        p.progress,
        t.note || ''
      ];
    });
  const sum = (idx) => rows.reduce((s, r) => s + num(r[idx]), 0);
  return {
    columns: PRINT_COLUMNS,
    rows,
    totals: {
      assigned: sum(5),
      quantity: sum(7),
      quality: sum(10),
      progress: sum(13)
    }
  };
}

/** Bảng tóm tắt A/B/C, KPI, tổng điểm, xếp loại cho phần cuối trang in. */
export function buildScoreSummary(member, computed) {
  return [
    ['A (số lượng)', computed.a],
    ['B (chất lượng)', computed.b],
    ['C (tiến độ)', computed.c],
    ['D (tỷ lệ đạt của nhóm)', computed.d || 0],
    ['KPI', computed.kpi],
    ['Điểm chung E', computed.common_score],
    ['Tổng điểm', computed.total],
    ['Nhóm KPI', computed.group_no],
    ['Xếp loại đề xuất', computed.rating],
    ['Người phụ trách', member?.full_name || '']
  ];
}

/**
 * Xuất tệp Excel cho một hoặc nhiều người.
 * @param {Array<{member:any, tasks:any[], computed:any}>} sheets
 * @param {(rows:any[][])=>any} toSheet hàm tạo worksheet của SheetJS
 * @param {any} XLSX thư viện đã nạp (để hàm này không phụ thuộc import tĩnh)
 */
export function buildWorkbook(sheets, toSheet, XLSX) {
  const wb = XLSX.utils.book_new();
  for (const s of sheets) {
    const built = buildPrintRows(s.tasks, { pointsOf: s.pointsOf });
    const summary = buildScoreSummary(s.member, s.computed);
    const data = [PRINT_COLUMNS, ...built.rows, [], ['Tổng', '', '', '', '', built.totals.assigned, '', built.totals.quantity, '', '', built.totals.quality, '', '', built.totals.progress], [], ...summary];
    const ws = toSheet(data);
    const name = String(s.member?.full_name || 'Bang diem').replace(/[\\/?*[\]:]/g, ' ').slice(0, 31);
    XLSX.utils.book_append_sheet(wb, ws, name);
  }
  return wb;
}
