// YÊU CẦU (KPI2): kiểm bảng Kiểm tra hệ thống import đúng hàm có thật và truyền đúng tham số; xuất văn bản không lộ email/khóa. KPI2-MARK:43
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as hc from '../src/lib/healthCheck.js';

const src = fs.readFileSync(new URL('../src/components/SystemCheckPanel.jsx', import.meta.url), 'utf8');
const m = /import \{([^}]+)\} from "\.\.\/lib\/healthCheck\.js"/.exec(src);
assert.ok(m, 'Panel không import từ healthCheck.js');
for (const part of m[1].split(',')) {
  const name = part.trim().split(/\s+as\s+/)[0];
  assert.equal(typeof hc[name], 'function', 'healthCheck.js không xuất ' + name);
}
assert.match(src, /location: window\.location/);
assert.ok(!/origin: window\.location\.origin/.test(src), 'Panel còn truyền origin sai tên tham số');

// Thiếu biến môi trường: dừng sớm, mục đầu không đạt, có tổng kết.
const items = await hc.runHealthCheck({ supabase: null, env: {}, location: { origin: 'https://x.test', pathname: '/app/' } });
assert.equal(items.length, 1);
assert.equal(items[0].ok, false);
assert.equal(hc.summarize(items).text, 'Còn 1 mục cần làm');

// Xuất văn bản: che email và token.
const text = hc.toPlainText([
  { name: 'nguoi.dung@kpi.local', ok: false, hint: 'eyJhbGciOiJIUzI1NiJ9.abc123.def456' },
  { name: 'Mục đạt', ok: true, hint: '' },
], '2026-12-09T00:00:00Z');
assert.ok(!text.includes('@'));
assert.ok(!text.includes('eyJ'));
assert.ok(text.includes('Còn 1 mục cần làm'));

console.log('PASS');
