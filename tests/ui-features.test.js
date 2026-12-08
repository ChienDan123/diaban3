// YÊU CẦU (KPI): quét nguồn xác nhận Layout có chuông đếm số và phím tắt N//, HomNay có hoàn tác KPI-MARK:53b
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const read = (p) => {
  const full = resolve(root, p);
  assert.ok(existsSync(full), 'Không thấy ' + p);
  return readFileSync(full, 'utf8');
};

test('Layout.jsx có chuông cảnh báo và đếm số', () => {
  const src = read('src/components/Layout.jsx');
  assert.match(src, /from 'lucide-react'/, 'thiếu import lucide-react');
  assert.match(src, /\bBell\b/, 'thiếu icon Bell');
  assert.match(src, /getTaskAlerts/, 'thiếu gọi getTaskAlerts');
  assert.match(src, /alertCount/, 'thiếu state alertCount');
  assert.match(src, /Cảnh báo:\s*\$\{alertCount\}/, 'thiếu aria-label đếm số');
});

test('Layout.jsx có phím tắt N và /', () => {
  const src = read('src/components/Layout.jsx');
  assert.match(src, /addEventListener\('keydown'/, 'thiếu đăng ký keydown');
  assert.match(src, /e\.key === 'n' \|\| e\.key === 'N'/, 'thiếu phím N');
  assert.match(src, /e\.key === '\/'/, 'thiếu phím /');
  assert.match(src, /nav\('\/them'\)/, 'phím N phải mở /them');
  assert.match(src, /data-search-input/, 'phím / cần data-search-input');
});

test('HomNay.jsx có hoàn tác sau khi hoàn thành', () => {
  const src = read('src/pages/HomNay.jsx');
  assert.match(src, /const \[undo, setUndo\] = useState/, 'thiếu state undo');
  assert.match(src, /handleUndo/, 'thiếu hàm handleUndo');
  assert.match(src, /Hoàn tác/, 'thiếu nút hiển thị chữ "Hoàn tác"');
  assert.match(src, /8000/, 'thiếu hạn 8 giây của hoàn tác');
});
