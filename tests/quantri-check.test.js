// YÊU CẦU (KPI2): nút Kiểm tra hệ thống ở trang Quản trị báo lỗi khi gọi thất bại, vẫn giữ tổng kết và nút sao chép; đọc mã nguồn, không gọi mạng. KPI2-MARK:47
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(root, 'src', 'pages', 'QuanTri.jsx'), 'utf8').replace(/\r\n/g, '\n');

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

const start = src.indexOf('const check = async () => {');
const end = start >= 0 ? src.indexOf('\n  };', start) : -1;
const body = start >= 0 && end > start ? src.slice(start, end) : '';

t('tìm thấy hàm check', () => {
  assert.ok(body.length > 0);
});

t('check có catch và báo lỗi bằng setMessage', () => {
  assert.match(body, /catch\s*\(/);
  assert.match(body, /setMessage\(/);
});

t('check luôn tắt trạng thái đang kiểm tra', () => {
  assert.match(body, /finally\s*\{[\s\S]*setChecking\(false\)/);
});

t('check xoá thông báo cũ và gọi đúng hàm có thật', () => {
  assert.match(body, /setMessage\(''\)/);
  assert.match(body, /buildReport\(await runSystemCheck\(\)\)/);
});

t('giữ tổng kết, nút sao chép lệnh sửa và chỉ admin xem được', () => {
  assert.match(src, /Còn \$\{/);
  assert.ok(src.includes('Sao chép lệnh sửa'));
  assert.ok(src.includes('Sao chép báo cáo'));
  assert.match(src, /if \(!isAdmin\) return/);
});

if (failed > 0) {
  console.log(`FAIL quantri-check.test.js (${total - failed}/${total})`);
  process.exit(1);
}
console.log(`PASS quantri-check.test.js (${total}/${total})`);
