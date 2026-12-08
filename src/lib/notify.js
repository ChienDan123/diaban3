// YÊU CẦU (KPI): tóm tắt đầu ngày (hàm thuần) KPI-MARK:76
export const summaryText = ({ overdue = 0, dueToday = 0, soon = 0 }) =>
  `Quá hạn: ${overdue}. Đến hạn hôm nay: ${dueToday}. Sắp đến hạn: ${soon}.`;

export const shouldNotify = (lastDate, today, total) => total > 0 && lastDate !== today;
