// YÊU CẦU (KPI2): dòng "Hôm nay cần X · Đã làm Y · Còn lại Z" trên thẻ Hôm nay (hàm thuần). KPI2-MARK:50

const num = (v) => Math.max(0, Math.floor(Number(v) || 0));

/** Z là phần còn lại của riêng hôm nay. Câu vượt/hụt lấy từ getEncouragement trong greeting.js. */
export function todayLine(s) {
  const need = num(s && s.todayTarget);
  const done = num(s && s.todayDone);
  return `Hôm nay cần ${need} · Đã làm ${done} · Còn lại ${Math.max(0, need - done)}`;
}
