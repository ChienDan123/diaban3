// YÊU CẦU (KPI2): test lõi chia chỉ tiêu bằng dữ liệu giả. KPI2-MARK:11
// Chạy: node tests/planner.test.js
// Nạp planner.js bằng cách bỏ chữ "export" để chạy được dù package.json không có "type":"module".
(async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const assertMod = await import('node:assert/strict');
  const assert = assertMod.default;
  const root = path.resolve(path.dirname(process.argv[1]), '..');
  const src = fs.readFileSync(path.join(root, 'src', 'lib', 'planner.js'), 'utf8');
  const body = src.replace(/^export\s+/gm, '') +
    '\nreturn { distributeQuota, getWorkDays, remainingWeekDays, encouragement, spread, mondayOf, addDays, weekdayOf };';
  const P = new Function(body)();

  let failed = 0;
  function t(name, fn) {
    try { fn(); console.log('ok - ' + name); } catch (e) { failed++; console.log('FAIL - ' + name + ': ' + e.message); }
  }
  const plans = (a) => a.map((r) => r.plan);
  function rle(a) {
    const o = [];
    a.forEach((x) => {
      const l = o[o.length - 1];
      if (l && l[0] === x) l[1]++; else o.push([x, 1]);
    });
    return o;
  }

  const month = P.getWorkDays('2026-01-01', '2026-01-31');

  t('tháng 1/2026 có 22 ngày làm việc', () => assert.equal(month.length, 22));

  t('chỉ tiêu 100 / 22 ngày: 12 ngày đầu 5, 10 ngày sau 4', () => {
    const r = P.distributeQuota({ target: 100, workDays: month, today: '2026-01-01', doneBefore: 0, doneToday: null });
    assert.deepEqual(rle(plans(r.days)), [[5, 12], [4, 10]]);
    assert.equal(r.todayNeed, 5);
    assert.equal(r.workDaysLeft, 22);
    assert.equal(r.status, 'on_track');
    assert.equal(r.weeks.reduce((s, w) => s + w.plan, 0), 100);
  });

  t('hôm nay làm 1 (kế hoạch 5): còn 99 chia 21 ngày = 15 ngày 5, 6 ngày 4', () => {
    const r = P.distributeQuota({ target: 100, workDays: month, today: '2026-01-01', doneBefore: 0, doneToday: 1 });
    assert.equal(r.remaining, 99);
    assert.equal(r.workDaysLeft, 21);
    assert.deepEqual(rle(plans(r.upcoming)), [[5, 15], [4, 6]]);
    assert.equal(r.todayLeft, 4);
    assert.equal(r.status, 'behind');
    assert.equal(r.nextDayNeed, 5);
    assert.ok(P.encouragement(r).text.includes('Ngày mai cần 5'));
  });

  t('hôm nay làm 10: còn 90 chia 21 ngày = 6 ngày 5, 15 ngày 4, trạng thái ahead', () => {
    const r = P.distributeQuota({ target: 100, workDays: month, today: '2026-01-01', doneBefore: 0, doneToday: 10 });
    assert.equal(r.remaining, 90);
    assert.deepEqual(rle(plans(r.upcoming)), [[5, 6], [4, 15]]);
    assert.equal(r.status, 'ahead');
    assert.ok(P.encouragement(r).text.includes('Vượt 5'));
  });

  t('tuần 5 đối tượng, ngày 1 làm 0: còn 5 chia 4 ngày = 2,1,1,1', () => {
    const wd = P.remainingWeekDays('2026-01-05');
    assert.equal(wd.length, 5);
    const r = P.distributeQuota({ target: 5, workDays: wd, today: '2026-01-05', doneBefore: 0, doneToday: 0 });
    assert.equal(r.remaining, 5);
    assert.deepEqual(plans(r.upcoming), [2, 1, 1, 1]);
    assert.equal(r.todayNeed, 1);
  });

  t('qua hạn còn thiếu: overdue và ghi số thiếu', () => {
    const a = P.distributeQuota({ target: 10, workDays: [], today: '2026-01-31', doneBefore: 0, doneToday: null });
    assert.equal(a.status, 'overdue');
    assert.equal(a.shortfall, 10);
    const b = P.distributeQuota({ target: 10, workDays: ['2026-01-30'], today: '2026-01-30', doneBefore: 3, doneToday: 2 });
    assert.equal(b.status, 'overdue');
    assert.equal(b.shortfall, 5);
    assert.equal(b.upcoming.length, 0);
    const c = P.distributeQuota({
      target: 10, today: '2026-02-02', dueDate: '2026-01-31', doneBefore: 4, doneToday: null,
      workDays: P.getWorkDays('2026-02-02', '2026-02-27')
    });
    assert.equal(c.status, 'overdue');
    assert.equal(c.shortfall, 6);
  });

  t('bỏ qua thứ Bảy, Chủ nhật và ngày nghỉ', () => {
    const w = P.getWorkDays('2026-01-02', '2026-01-09');
    assert.equal(w.length, 6);
    assert.ok(!w.includes('2026-01-03') && !w.includes('2026-01-04'));
    const h = P.getWorkDays('2026-01-01', '2026-01-31', { holidays: ['2026-01-01'] });
    assert.equal(h.length, 21);
    assert.ok(h.every((d) => { const x = P.weekdayOf(d); return x !== 0 && x !== 6; }));
    const sat = P.getWorkDays('2026-01-01', '2026-01-31', { workWeekdays: [1, 2, 3, 4, 5, 6] });
    assert.equal(sat.length, 27);
  });

  t('vượt chỉ tiêu: done và surplus', () => {
    const a = P.distributeQuota({ target: 10, workDays: month, today: '2026-01-01', doneBefore: 12, doneToday: null });
    assert.equal(a.status, 'done');
    assert.equal(a.remaining, 0);
    assert.equal(a.surplus, 2);
    assert.ok(P.encouragement(a).text.includes('vượt 2'));
    const b = P.distributeQuota({ target: 100, workDays: month, today: '2026-01-01', doneBefore: 95, doneToday: 5 });
    assert.equal(b.status, 'done');
  });

  t('hôm nay là ngày nghỉ: todayNeed = 0, chia cho các ngày sau', () => {
    const wd = P.getWorkDays('2026-01-03', '2026-01-09');
    const r = P.distributeQuota({ target: 5, workDays: wd, today: '2026-01-03', doneBefore: 0, doneToday: 0 });
    assert.equal(r.todayNeed, 0);
    assert.deepEqual(plans(r.upcoming), [1, 1, 1, 1, 1]);
    assert.equal(r.status, 'on_track');
  });

  t('chia cho 0 ngày không lỗi', () => {
    assert.deepEqual(P.spread(5, 0), []);
    const a = P.distributeQuota({ target: 5, workDays: [], today: '2026-01-05', doneBefore: 0, doneToday: null });
    assert.equal(a.workDaysLeft, 0);
    assert.deepEqual(a.days, []);
    assert.equal(a.status, 'overdue');
    const b = P.distributeQuota({ target: 0, workDays: [], today: '2026-01-05', doneBefore: 0, doneToday: null });
    assert.equal(b.status, 'done');
    assert.doesNotThrow(() => P.distributeQuota());
  });

  if (failed) { console.log('FAIL'); process.exit(1); }
  console.log('PASS');
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
