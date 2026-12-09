// YÊU CẦU (KPI2): trang Thống kê dùng token màu chủ đề, không còn màu xám cố định. KPI2-MARK:62
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/pages/ThongKe.jsx', import.meta.url), 'utf8');
assert.doesNotMatch(src, /\b(slate|rose)-\d+/);
assert.match(src, /const FIELD = '[^']*border-kpi-border[^']*bg-kpi-card[^']*text-kpi-text/);
assert.match(src, /border-kpi-danger/);
console.log('PASS');
