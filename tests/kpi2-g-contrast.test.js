// YÊU CẦU (KPI2): màu chữ và nút đạt tương phản 4.5, thang xám chuyển sang tông xanh ở một chỗ. KPI2-MARK:63
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import config from '../tailwind.config.js';

const { slate, ivory, night, brand } = config.theme.extend.colors;
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

assert.ok(slate, 'chưa có thang slate tông xanh');
for (const [fg, bg] of [[slate[500], '#FFFFFF'], [slate[500], ivory], [slate[600], ivory], [slate[300], night], [slate[400], night], ['#FFFFFF', slate[900]], ['#FFFFFF', brand[700]], ['#FFFFFF', '#B45309']]) {
  assert.ok(ratio(fg, bg) >= 4.5, fg + ' trên ' + bg + ' chỉ đạt ' + ratio(fg, bg).toFixed(2));
}
const home = readFileSync(new URL('../src/pages/HomNay.jsx', import.meta.url), 'utf8');
assert.doesNotMatch(home, /bg-emerald-600|bg-amber-500/);
console.log('PASS');
