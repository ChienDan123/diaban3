// YÊU CẦU (KPI2): test lõi chia chỉ tiêu, dữ liệu GIẢ. KPI2-MARK:11
// Chạy từ thư mục gốc dự án: node tests/planner.test.js (chạy được dù package.json là CommonJS hay ESM)
(async () => {
  const fs = typeof require === 'function' ? require('fs') : await import('node:fs');
  const path = typeof require === 'function' ? require('path') : await import('node:path');
  const src = fs.readFileSync(path.resolve('src/lib/planner.js'), 'utf8').replace(/^export\s+/gm, '');
  const P = new Function(src + '\nreturn { distributeQuota, distributeWeek, splitEven, workdaysBetween, weekStart, addDays, encourage };')();

  let fail = 0;
  const eq = (name, got, want) => {
    const ok = JSON.stringify(got) === JSON.stringify(want);
    if (!ok) { fail++; console.log('FAIL ' + name + '\n  got:  ' + JSON.stringify(got) + '\n  want: ' + JSON.stringify(want)); }
  };
  const planned = (r) => r.days.map((d) => d.planned);
  const rep = (n, v) => Array(n).fill(v);

  // Ngày làm việc: tháng giả 2025-09 có 22 ngày (T2-T6)
  const m = P.workdaysBetween('2025-09-01', '2025-09-30');
  eq('22 ngày làm việc', m.length, 22);
  eq('bỏ thứ Bảy/Chủ nhật', m.some((d) => ['2025-09-06', '2025-09-07', '2025-09-13'].includes(d)), false);
  eq('ngày nghỉ bị bỏ', P.workdaysBetween('2025-09-01', '2025-09-30', { holidays: ['2025-09-02'] }).length, 21);
  eq('bật thứ Bảy', P.workdaysBetween('2025-09-01', '2025-09-30', { saturday: true }).length, 26);
  eq('ghi đè theo việc', P.workdaysBetween('2025-09-01', '2025-09-07', { weekdays: [1, 3] }), ['2025-09-01', '2025-09-03']);
  eq('khoảng ngược', P.workdaysBetween('2025-09-10', '2025-09-01'), []);
  eq('đầu tuần', [P.weekStart('2025-09-03'), P.weekStart('2025-09-07')], ['2025-09-01', '2025-09-01']);

  // Chỉ tiêu 100 / 22 ngày, chưa báo cáo: 12 ngày đầu 5, 10 ngày sau 4
  let r = P.distributeQuota({ target: 100, workDays: m, doneBefore: 0 });
  eq('100/22', planned(r), [...rep(12, 5), ...rep(10, 4)]);
  eq('100/22 hôm nay', [r.todayNeed, r.workDaysLeft, r.remaining], [5, 22, 100]);

  // Hôm nay làm 1: còn 99 chia 21 ngày: 15 ngày 5, 6 ngày 4
  r = P.distributeQuota({ target: 100, workDays: m, doneBefore: 0, doneToday: 1 });
  eq('còn 99', [r.remaining, r.todayNeed, r.todayLeft], [99, 5, 4]);
  eq('99/21', planned(r).slice(1), [...rep(15, 5), ...rep(6, 4)]);

  // Hôm nay làm 10: còn 90 chia 21 ngày: 6 ngày 5, 15 ngày 4
  r = P.distributeQuota({ target: 100, workDays: m, doneBefore: 0, doneToday: 10 });
  eq('90/21', planned(r).slice(1), [...rep(6, 5), ...rep(15, 4)]);
  eq('ahead', [r.status, r.remaining, r.over], ['ahead', 90, 0]);
  eq('tổng bảng = còn lại', planned(r).slice(1).reduce((a, b) => a + b, 0), 90);

  // Tuần 5 đối tượng, 5 ngày, ngày 1 làm 0: còn 5 chia 4 ngày: 2,1,1,1
  const wk = P.workdaysBetween('2025-09-01', '2025-09-05');
  r = P.distributeWeek({ objects: 5, workDays: wk, doneBefore: 0, doneToday: 0 });
  eq('tuần 5 đối tượng', planned(r).slice(1), [2, 1, 1, 1]);
  eq('tuần gộp', [r.weeks.length, r.weeks[0].weekStart], [1, '2025-09-01']);

  // Qua hạn còn thiếu
  r = P.distributeQuota({ target: 10, workDays: [], doneBefore: 6 });
  eq('overdue hết ngày', [r.status, r.shortfall], ['overdue', 4]);
  r = P.distributeQuota({ target: 10, workDays: ['2025-09-30'], doneBefore: 9, doneToday: 0, dayEnded: true });
  eq('overdue ngày cuối', [r.status, r.shortfall], ['overdue', 1]);

  // Vượt chỉ tiêu
  r = P.distributeQuota({ target: 100, workDays: m, doneBefore: 100 });
  eq('done sẵn', [r.status, r.remaining, r.todayNeed], ['done', 0, 0]);
  r = P.distributeQuota({ target: 100, workDays: m, doneBefore: 90, doneToday: 30 });
  eq('vượt', [r.status, r.over], ['done', 20]);

  // Chia cho 0 ngày không lỗi
  r = P.distributeQuota({ target: 5, workDays: [], doneBefore: 0 });
  eq('0 ngày', [r.status, r.workDaysLeft, r.days, r.weeks, Number.isNaN(r.todayNeed)], ['overdue', 0, [], [], false]);
  eq('rỗng', P.distributeQuota().status, 'done');
  eq('splitEven 0', P.splitEven(7, 0), []);

  // Hôm nay là ngày nghỉ: không có chỉ tiêu hôm nay, tổng vẫn đủ
  const sat = P.workdaysBetween('2025-09-08', '2025-09-12');
  r = P.distributeQuota({ target: 5, workDays: sat, doneBefore: 0, today: '2025-09-06' });
  eq('hôm nay nghỉ', [r.todayNeed, planned(r)], [0, [1, 1, 1, 1, 1]]);

  // Thông báo
  r = P.distributeQuota({ target: 100, workDays: m, doneBefore: 0, doneToday: 8 });
  eq('thông báo vượt', r.message.startsWith('Vượt 3'), true);
  r = P.distributeQuota({ target: 100, workDays: m, doneBefore: 0, doneToday: 1, dayEnded: true });
  eq('thông báo hụt', [r.status, r.message], ['behind', 'Ngày mai cần 5 để bù.']);

  if (fail) { console.log('FAIL: ' + fail + ' lỗi'); process.exitCode = 1; } else { console.log('PASS'); }
})();
