// YÊU CẦU (KPI2): văn bản xuất từ Kiểm tra hệ thống không chứa email, token, khóa; dữ liệu GIẢ. KPI2-MARK:46
import assert from 'node:assert/strict';
import { buildReport, reportText } from '../src/lib/syscheck.js';

const FAKE_MAIL = 'nguoi.dung@kpi.local';
const FAKE_JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiZ2lhIn0.chuky_gia-123';
const FAKE_KEY = 'sb_secret_GiaGiaGia123';
const HIDDEN = '[đã ẩn]';

let total = 0;
let failed = 0;
function t(name, fn) {
  total++;
  try {
    fn();
    console.log('  ok   ' + name);
  } catch (e) {
    failed++;
    console.log('  LỖI  ' + name + ': ' + e.message);
  }
}
const leaks = (text) => [FAKE_MAIL, FAKE_JWT, FAKE_KEY].filter((s) => text.includes(s));
const base = { env: { url: 'x', key: 'y' }, reachable: true, session: true };

t('lỗi ping chứa email và token đều bị che', () => {
  const text = reportText(buildReport({ ...base, ping: { ok: false, message: `lỗi ${FAKE_MAIL} ${FAKE_JWT}` } }));
  assert.deepEqual(leaks(text), []);
  assert.ok(text.includes(HIDDEN));
});

t('lỗi cơ sở dữ liệu chứa khóa và email đều bị che', () => {
  const text = reportText(buildReport({ ...base, db: { error: `lỗi ${FAKE_KEY} ${FAKE_MAIL}` } }));
  assert.deepEqual(leaks(text), []);
  assert.ok(text.includes(HIDDEN));
});

t('lỗi kpi_health_check chứa email bị che', () => {
  const text = reportText(buildReport({ ...base, health: { error: FAKE_MAIL } }));
  assert.deepEqual(leaks(text), []);
});

t('giữ dấu trạng thái và nội dung thường', () => {
  const text = reportText(buildReport({ env: { url: 'a', key: 'b' }, reachable: true, session: false }));
  assert.ok(text.includes('✓ Có VITE_SUPABASE_URL'));
  assert.ok(text.includes('✗ Có phiên đăng nhập'));
  assert.equal(reportText([{ status: 'ok', label: 'Có VITE_SUPABASE_URL', fix: '', sql: '' }]), '✓ Có VITE_SUPABASE_URL');
});

t('danh sách rỗng hoặc null cho chuỗi rỗng', () => {
  assert.equal(reportText(null), '');
  assert.equal(reportText([]), '');
});

if (failed > 0) {
  console.log(`FAIL syscheck-export.test.js (${total - failed}/${total})`);
  process.exit(1);
}
console.log(`PASS syscheck-export.test.js (${total}/${total})`);
