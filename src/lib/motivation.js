Dán thành file mới. `nextDayNeed` do nơi gọi tính từ `distributeQuota`. Khi dán code trang Hôm nay tôi sẽ nối đúng tên trường.

```js
// YÊU CẦU (KPI2): Lời chào theo giờ, câu động viên, huy hiệu thành tích KPI2-MARK:50
const pick = (arr, seed = 0) => arr[Math.abs(Math.trunc(Number(seed) || 0)) % arr.length];

export function greeting(hour) {
  const h = Number(hour);
  if (!Number.isFinite(h)) return 'Xin chào';
  if (h < 11) return 'Chào buổi sáng';
  if (h < 14) return 'Chào buổi trưa';
  if (h < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

export function greetingLine({ name, hour, taskCount = 0 }) {
  const who = name ? `, ${name}` : '';
  const n = Number(taskCount) || 0;
  const tail = n > 0 ? `Hôm nay bạn có ${n} việc cần theo dõi.` : 'Hôm nay chưa có việc nào cần báo cáo.';
  return `${greeting(hour)}${who}! ${tail}`;
}

export function encourage({ status, needToday = 0, doneToday = 0, nextDayNeed = null, remaining = 0, seed = 0 }) {
  if (status === 'done') {
    return pick(['Tuyệt vời! Chỉ tiêu đã hoàn thành trọn vẹn.', 'Hoàn thành xuất sắc, hãy tự thưởng cho mình giờ nghỉ nhé.'], seed);
  }
  if (status === 'overdue') {
    return `Đã quá hạn, còn thiếu ${remaining}. Hãy trao đổi để điều chỉnh kế hoạch.`;
  }
  if (needToday <= 0 && doneToday <= 0) {
    return 'Hôm nay chưa có chỉ tiêu. Làm trước một chút sẽ giúp các ngày sau nhẹ hơn.';
  }
  if (doneToday > needToday) {
    return `Vượt ${doneToday - needToday}, ngày mai nhẹ hơn. Làm tốt lắm!`;
  }
  if (doneToday === needToday) {
    return pick(['Đủ chỉ tiêu hôm nay, giữ vững phong độ!', 'Hoàn thành chỉ tiêu ngày, rất đều tay!'], seed);
  }
  const bu = Number.isFinite(nextDayNeed) && nextDayNeed > 0
    ? ` Nếu hôm nay chưa kịp, ngày mai cần ${nextDayNeed} để bù.`
    : '';
  if (doneToday <= 0) return `Bắt đầu thôi nào, hôm nay cần ${needToday}.${bu}`;
  return `Cố lên, còn ${needToday - doneToday} nữa là đủ hôm nay.${bu}`;
}

export function achievementBadges({ doneToday = 0, needToday = 0, weekDone = 0, weekTarget = 0 }) {
  const out = [];
  if (needToday > 0 && doneToday >= needToday) out.push('Đạt chỉ tiêu ngày');
  if (weekTarget > 0 && weekDone >= weekTarget) out.push('Đạt chỉ tiêu tuần');
  return out;
}
