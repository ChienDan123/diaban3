// YÊU CẦU (KPI2): ba Edge Function có chế độ ping khớp Kiểm tra hệ thống, Secret đúng tên, không lộ mật khẩu khởi tạo; đọc mã nguồn, không gọi mạng. KPI2-MARK:25
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EDGE_FUNCTIONS } from '../src/lib/healthCheck.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');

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

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full, out);
    else if (/\.(js|jsx)$/.test(name)) out.push(full);
  }
  return out;
}

t('package.json dùng module ES', () => {
  assert.equal(JSON.parse(read('package.json')).type, 'module');
});

t('Kiểm tra hệ thống ping đúng ba hàm', () => {
  assert.deepEqual([...EDGE_FUNCTIONS].sort(), ['admin-manage-user', 'bootstrap-admin', 'change-username']);
});

for (const fn of EDGE_FUNCTIONS) {
  t(`${fn}: có file, có chế độ ping và trả ok true`, () => {
    const code = read('supabase', 'functions', fn, 'index.ts');
    assert.match(code, /ping/);
    assert.match(code, /ok\s*:\s*true/);
  });
}

t('bootstrap-admin đọc Secret ADMIN_BOOTSTRAP_PASSWORD', () => {
  assert.match(read('supabase', 'functions', 'bootstrap-admin', 'index.ts'), /ADMIN_BOOTSTRAP_PASSWORD/);
});

t('README nhắc đủ ba hàm và tên Secret', () => {
  const readme = read('README.md');
  for (const fn of EDGE_FUNCTIONS) assert.ok(readme.includes(fn), 'README thiếu ' + fn);
  assert.ok(readme.includes('ADMIN_BOOTSTRAP_PASSWORD'));
});

t('mật khẩu khởi tạo không nằm trong mã nguồn hay README', () => {
  const files = [
    ...EDGE_FUNCTIONS.map((fn) => read('supabase', 'functions', fn, 'index.ts')),
    read('README.md')
  ];
  for (const text of files) assert.ok(!/Admin123/i.test(text));
});

t('giao diện không có khóa JWT viết cứng', () => {
  for (const file of walk(path.join(root, 'src'))) {
    const text = fs.readFileSync(file, 'utf8');
    assert.ok(!/eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\./.test(text), 'JWT viết cứng trong ' + path.relative(root, file));
  }
});

if (failed > 0) {
  console.log(`FAIL kpi2-edge-ping.test.js (${total - failed}/${total})`);
  process.exit(1);
}
console.log(`PASS kpi2-edge-ping.test.js (${total}/${total})`);
