// YÊU CẦU (KPI): kiểm mã nguồn nhánh D — HashRouter, provider google, marker 30–39 KPI-MARK:39
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const read = (p) => readFileSync(join(root, p), 'utf8');

// YÊU CẦU (KPI2): điểm vào hiện là main.jsx với cổng đăng nhập Gate, không còn render App. KPI2-MARK:37
test('main.jsx dùng HashRouter, AuthProvider và cổng đăng nhập', () => {
  const s = read('src/main.jsx');
  assert.match(s, /HashRouter/);
  assert.match(s, /<AuthProvider>\s*<Gate \/>/);
  assert.match(s, /gateState\(/);
});

test('App.jsx khai báo đủ route chính', () => {
  const s = read('src/App.jsx');
  for (const p of ['/login', '/pending', '/today', '/tasks', '/catalog', '/scores', '/me', '/team']) {
    // YÊU CẦU (KPI2): App.jsx dùng route lồng nhau viết tương đối (path="tasks"), nên nhận cả dạng tuyệt đối lẫn tương đối. KPI2-MARK:37
    const rel = p.replace(/^\//, '');
    assert.ok(
      s.includes(`"${p}"`) || s.includes(`'${p}'`) || s.includes(`path="${rel}"`) || s.includes(`path='${rel}'`),
      `thiếu route ${p}`
    );
  }
});

test('Login có nút đăng nhập Google', () => {
  const s = read('src/pages/Login.jsx');
  assert.match(s, /Đăng nhập bằng Google/);
});

test('AuthContext dùng provider google qua Supabase', () => {
  const s = read('src/contexts/AuthContext.jsx');
  assert.match(s, /provider:\s*'google'/);
  assert.match(s, /signInWithOAuth/);
});

test('Layout có thanh điều hướng tiếng Việt và nút sáng/tối', () => {
  const s = read('src/components/Layout.jsx');
  for (const label of ['Hôm nay', 'Công việc', 'Danh mục', 'Điểm', 'Tôi']) {
    assert.ok(s.includes(label), `thiếu nhãn ${label}`);
  }
  assert.match(s, /useTheme/);
});

test('useTheme lưu lựa chọn vào localStorage', () => {
  const s = read('src/hooks/useTheme.js');
  assert.match(s, /localStorage\.setItem\(KEY/);
  assert.match(s, /classList\.add\('dark'\)/);
});

test('ProtectedRoute chặn chưa đăng nhập và chưa được cấp quyền', () => {
  const s = read('src/components/ProtectedRoute.jsx');
  assert.match(s, /Navigate to="\/login"/);
  assert.match(s, /Navigate to="\/pending"/);
});

test('mỗi file nguồn nhánh D có marker KPI-MARK thuộc 30–39', () => {
  const files = [
    'src/main.jsx',
    'src/App.jsx',
    'src/index.css',
    'src/contexts/AuthContext.jsx',
    'src/components/ProtectedRoute.jsx',
    'src/components/Layout.jsx',
    'src/hooks/useTheme.js',
    'src/pages/Login.jsx',
    'src/pages/PendingApproval.jsx',
    'src/pages/Me.jsx'
  ];
  for (const f of files) {
    const s = read(f);
    const m = s.match(/KPI-MARK:(\d+)/);
    assert.ok(m, `${f} thiếu marker`);
    const n = Number(m[1]);
    assert.ok(n >= 30 && n <= 39, `${f} marker ${n} ngoài 30–39`);
  }
});
