// YÊU CẦU (KPI2): file nhánh B, C, H không còn chữ thừa ở đầu, mã bước hướng dẫn khớp healthCheck.js, ping và already_bootstrapped khớp README-functions. KPI2-MARK:12
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (rel) => fs.readFileSync(root + rel, 'utf8').replace(/\r\n/g, '\n');

let passed = 0;
function t(name, fn) {
  fn();
  passed += 1;
  console.log('  ok - ' + name);
}

const FILES = [
  'src/lib/planner.js',
  'tests/planner.test.js',
  'supabase/functions/_shared/common.ts',
  'supabase/functions/bootstrap-admin/index.ts',
  'supabase/functions/change-username/index.ts',
  'supabase/functions/admin-manage-user/index.ts',
  'docs/HUONG-DAN-KPI2.md',
];
const FUNCS = ['bootstrap-admin', 'change-username', 'admin-manage-user'];
const STEPS = ['cau-hinh-env', 'chay-migration', 'tat-xac-nhan-email', 'deploy-ham', 'url-dang-nhap'];

t('dòng 1 của 7 file là dòng chú thích YÊU CẦU (KPI2), không lẫn chữ giải thích', () => {
  for (const rel of FILES) {
    const first = read(rel).split('\n')[0];
    assert.match(first, /^(\/\/|<!--) YÊU CẦU \(KPI2\):.*KPI2-MARK:\d+/, rel + ' dòng 1: ' + first);
  }
});

t('không có dòng mẫu của công cụ ở bất kỳ chỗ nào trong 7 file', () => {
  for (const rel of FILES) {
    const text = read(rel);
    assert.ok(!/^THAY BẰNG:/m.test(text), rel + ' còn dòng THAY BẰNG:');
    assert.ok(!/^HOÀN TÁC:/m.test(text), rel + ' còn dòng HOÀN TÁC:');
    assert.ok(!/^\(trống, file mới\)/m.test(text), rel + ' còn dòng (trống, file mới)');
    assert.ok(!/^\(không có, file mới\)/m.test(text), rel + ' còn dòng (không có, file mới)');
    assert.ok(!/^```/m.test(text), rel + ' còn dòng rào ```');
  }
});

t('mã bước trong hướng dẫn khớp trường step của healthCheck.js', () => {
  const hc = read('src/lib/healthCheck.js');
  const doc = read('docs/HUONG-DAN-KPI2.md');
  for (const s of STEPS) {
    assert.ok(hc.includes("'" + s + "'"), 'healthCheck.js không dùng mã bước ' + s);
    assert.ok(doc.includes('id="' + s + '"'), 'hướng dẫn thiếu id="' + s + '"');
  }
});

// YÊU CẦU (KPI2): ping nằm trong serveFn của common.ts và chạy trước khi kiểm quyền; mỗi index.ts chỉ cần dùng serveFn. KPI2-MARK:25
t('ba Edge Function ping qua serveFn của common.ts, trả ok và ping trước khi kiểm quyền', () => {
  const common = read('supabase/functions/_shared/common.ts');
  assert.ok(common.includes('body.ping === true'), 'common.ts thiếu chế độ ping');
  assert.ok(common.includes('ok: true, ping: true'), 'common.ts ping chưa trả ok: true, ping: true');
  assert.ok(common.indexOf('body.ping === true') < common.indexOf('await run(body'), 'ping phải chạy trước run()');
  for (const fn of FUNCS) {
    const src = read('supabase/functions/' + fn + '/index.ts');
    assert.ok(src.includes('serveFn("' + fn + '"'), fn + ' không dùng serveFn nên không có ping');
  }
});

// YÊU CẦU (KPI2): admin-manage-user nhận đúng tên trường mà AdminUsers.jsx đang gửi và trả locked. KPI2-MARK:23
t('admin-manage-user nhận user_id, password, lock/unlock và trả locked', () => {
  const src = read('supabase/functions/admin-manage-user/index.ts');
  assert.ok(src.includes('body.user_id'), 'thiếu user_id');
  assert.ok(src.includes('body.password'), 'thiếu password cho reset_password');
  assert.ok(/rawAction === "lock" \|\| rawAction === "unlock"/.test(src), 'thiếu lock/unlock');
  assert.ok(src.includes('locked: b || p.disabled === true'), 'thiếu trường locked');
  assert.ok(src.includes('body.userId'), 'phải giữ tên cũ userId');
  assert.ok(src.includes('body.newPassword'), 'phải giữ tên cũ newPassword');
});

t('bootstrap-admin trả mã already_bootstrapped khi đã có admin', () => {
  const src = read('supabase/functions/bootstrap-admin/index.ts');
  assert.ok(/code: "already_bootstrapped"[^\n]*409/.test(src));
});

t('không file nào ghi mật khẩu khởi tạo', () => {
  for (const rel of FILES) {
    assert.ok(!/Admin123/i.test(read(rel)), rel + ' chứa mật khẩu khởi tạo');
  }
});

console.log('PASS ' + passed + ' test');
