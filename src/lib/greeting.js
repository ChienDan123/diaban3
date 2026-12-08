// YÊU CẦU (KPI2): lời chào, câu động viên, huy hiệu (hàm thuần, không phụ thuộc React/Supabase). KPI2-MARK:67

export function getGreeting(date, name, taskCount) {
  const h = date.getHours();
  let part = 'Chào buổi tối';
  if (h >= 5 && h < 11) part = 'Chào buổi sáng';
  else if (h >= 11 && h < 14) part = 'Chào buổi trưa';
  else if (h >= 14 && h < 18) part = 'Chào buổi chiều';
  const who = name ? ', ' + name : '';
  const n = Number(taskCount) || 0;
  const tail = n > 0
    ? 'Hôm nay bạn có ' + n + ' việc cần làm.'
    : 'Hôm nay chưa có việc nào cần làm.';
  return part + who + '! ' + tail;
}

// status: 'on_track' | 'ahead' | 'behind' | 'overdue' | 'done'
export function getEncouragement(info) {
  const status = info && info.status;
  const done = Number(info && info.todayDone) || 0;
  const target = Number(info && info.todayTarget) || 0;
  const tomorrowNeed = Number(info && info.tomorrowNeed) || 0;

  if (status === 'overdue') {
    return 'Đã quá hạn. Hãy cập nhật tiến độ hoặc trao đổi lại hạn cuối.';
  }
  if (status === 'done') {
    return 'Đã hoàn thành chỉ tiêu. Làm tốt lắm!';
  }
  if (target > 0 && done > target) {
    return 'Vượt ' + (done - target) + ', ngày mai nhẹ hơn.';
  }
  if (target > 0 && done < target && tomorrowNeed > 0) {
    return 'Ngày mai cần ' + tomorrowNeed + ' để bù.';
  }
  if (status === 'ahead') {
    return 'Đang vượt tiến độ. Tiếp tục phát huy!';
  }
  return 'Đang đúng tiến độ. Cứ giữ nhịp này!';
}

export function getBadges(info) {
  const out = [];
  const td = Number(info && info.todayDone) || 0;
  const tt = Number(info && info.todayTarget) || 0;
  const wd = Number(info && info.weekDone) || 0;
  const wt = Number(info && info.weekTarget) || 0;
  if (tt > 0 && td >= tt) out.push({ key: 'day', label: 'Hoàn thành chỉ tiêu ngày' });
  if (wt > 0 && wd >= wt) out.push({ key: 'week', label: 'Hoàn thành chỉ tiêu tuần' });
  return out;
}

// YÊU CẦU (KPI2): đổi kết quả buildSchedule sang dữ liệu cho câu động viên và huy hiệu. KPI2-MARK:69
// s: kết quả buildSchedule (remainingWorkdays, leftQty, todayTarget, todayDone, status); week: { done, target }
export function scheduleToInfo(s, week) {
  const w = week || {};
  if (!s) return { status: 'on_track', todayDone: 0, todayTarget: 0, tomorrowNeed: 0, weekDone: 0, weekTarget: 0 };
  const days = Number(s.remainingWorkdays) || 0;
  const left = Number(s.leftQty) || 0;
  return {
    status: s.status,
    todayDone: Number(s.todayDone) || 0,
    todayTarget: Number(s.todayTarget) || 0,
    tomorrowNeed: days > 1 ? Math.ceil(left / (days - 1)) : 0,
    weekDone: Number(w.done) || 0,
    weekTarget: Number(w.target) || 0
  };
}
