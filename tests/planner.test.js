(file mới, không có đoạn cũ)

THAY BẰNG:

```js
// YÊU CẦU (KPI2): kiểm thử chia chỉ tiêu bằng dữ liệu GIẢ. KPI2-MARK:11
async function load() {
  const { pathToFileURL, fileURLToPath } = await import('node:url');
  const path = await import('node:path');
  const fs = await import('node:fs');
  const file = path.resolve(path.dirname(fileURLToPath(pathToFileURL(process.argv[1]))), '../src/lib/planner.js');
  try {
    return await import(pathToFileURL(file).href);
  } catch (e) {
    const src = fs.readFileSync(file, 'utf8').replace(/^export /gm, '');
    const names = [...src.matchAll(/^function (\w+)/gm)].map((m) => m[1]);
    return new Function(src + '\nreturn {' + names.join(',') + '};')();
  }
}

async function main() {
  const assert = (await import('node:assert')).default;
  const { listWorkDays, splitEven, distributeQuota } = await load();
  let n = 0;
  const t = (name, fn) => { fn(); n++; console.log('ok -', name); };
  const counts = (arr) => arr.join(',');

  const month = listWorkDays('2026-03-01', '2026-03-31');
  t('tháng 3/2026 có 22 ngày làm việc', () => assert.equal(month.length, 22));
  t('ngày nghỉ bị bỏ qua', () => assert.equal(listWorkDays('2026-03-01', '2026-03-31', { holidays: ['2026-03-10'] }).length, 21));
  t('thứ Bảy/Chủ nhật bị bỏ qua, bật thứ Bảy thì có', () => {
    const d = listWorkDays('2026-03-02', '2026-03-08');
    assert.equal(d.length, 5);
    assert.ok(!d.includes('2026-03-07') && !d.includes('2026-03-08'));
    assert.equal(listWorkDays('2026-03-02', '2026-03-08', { workWeekdays: [1, 2, 3, 4, 5, 6] }).length, 6);
  });
  t('splitEven: dư cộng cho ngày đầu', () => assert.equal(counts(splitEven(10, 4)), '3,3,2,2'));

  t('100/22 ngày: 12 ngày đầu 5, 10 ngày sau 4', () => {
    const r = distributeQuota({ target: 100, workDays: month, doneBefore: 0, doneToday: 0 });
    assert.equal(r.todayNeed, 5);
    assert.equal(counts(r.days.map((x) => x.planned)), counts([...Array(12).fill(5), ...Array(10).fill(4)]));
    assert.equal(r.days.reduce((s, x) => s + x.planned, 0), 100);
    assert.equal(r.status, 'on_track');
  });
  t('hôm nay làm 1: còn 99 chia 21 ngày, 15 ngày 5 và 6 ngày 4', () => {
    const r = distributeQuota({ target: 100, workDays: month, doneBefore: 0, doneToday: 1 });
    assert.equal(r.remaining, 99);
    assert.equal(r.todayNeed, 5);
    assert.equal(r.todayLeft, 4);
    const f = r.days.filter((x) => !x.isToday).map((x) => x.planned);
    assert.equal(f.length, 21);
    assert.equal(counts(f), counts([...Array(15).fill(5), ...Array(6).fill(4)]));
    assert.equal(r.status, 'behind');
  });
  t('hôm nay làm 10: còn 90 chia 21 ngày, 6 ngày 5 và 15 ngày 4', () => {
    const r = distributeQuota({ target: 100, workDays: month, doneBefore: 0, doneToday: 10 });
    assert.equal(r.remaining, 90);
    assert.equal(r.todayOver, 5);
    const f = r.days.filter((x) => !x.isToday).map((x) => x.planned);
    assert.equal(counts(f), counts([...Array(6).fill(5), ...Array(15).fill(4)]));
    assert.equal(r.status, 'ahead');
  });
  t('tuần 5 đối tượng, 5 ngày, ngày 1 làm 0 (đã chốt): ngày đầu 2, còn lại 1', () => {
    const wk = listWorkDays('2026-03-02', '2026-03-06');
    const r = distributeQuota({ target: 5, workDays: wk, doneBefore: 0, doneToday: 0, reported: true });
    assert.equal(r.workDaysLeft, 5);
    assert.equal(counts(r.days.filter((x) => !x.isToday).map((x) => x.planned)), '2,1,1,1');
    assert.equal(r.status, 'behind');
    assert.equal(r.weeks.length, 1);
    assert.equal(r.weeks[0].planned, 1 + 2 + 1 + 1 + 1);
  });
  t('quá hạn còn thiếu -> overdue và ghi số thiếu', () => {
    const r = distributeQuota({ target: 10, workDays: ['2026-03-06'], doneBefore: 3, doneToday: 2 });
    assert.equal(r.status, 'overdue');
    assert.equal(r.shortfall, 5);
  });
  t('vượt chỉ tiêu -> done, ngày sau không còn việc', () => {
    const r = distributeQuota({ target: 10, workDays: month, doneBefore: 6, doneToday: 6 });
    assert.equal(r.status, 'done');
    assert.equal(r.over, 2);
    assert.ok(r.days.filter((x) => !x.isToday).every((x) => x.planned === 0));
  });
  t('0 ngày làm việc không lỗi', () => {
    const a = distributeQuota({ target: 5, workDays: [], doneBefore: 0, doneToday: 0 });
    assert.equal(a.status, 'overdue');
    assert.equal(a.shortfall, 5);
    assert.equal(distributeQuota({ target: 0, workDays: [] }).status, 'done');
    assert.doesNotThrow(() => distributeQuota());
  });
  t('ngày xét không phải ngày làm việc: chia đều cho các ngày sau', () => {
    const r = distributeQuota({ target: 10, workDays: listWorkDays('2026-03-07', '2026-03-13'), date: '2026-03-07', doneBefore: 0, doneToday: 0 });
    assert.equal(r.todayNeed, 0);
    assert.equal(counts(r.days.map((x) => x.planned)), '2,2,2,2,2');
  });
  console.log('PASS (' + n + ' kiểm tra)');
}
main().catch((e) => { console.error('FAIL:', e.message); process.exit(1); });
