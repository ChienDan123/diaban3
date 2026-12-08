// YÊU CẦU (KPI2): kiểm nối theme.css, token Tailwind và độ tương phản chữ/nền (AA 4,5:1). KPI2-MARK:69
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

function lum(hex) {
  const h = hex.replace('#', '');
  const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function ratio(a, b) {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
function vars(block) {
  const out = {};
  for (const m of block.matchAll(/--([a-z0-9-]+):\s*(#[0-9A-Fa-f]{6})\s*;/g)) out[m[1]] = m[2];
  return out;
}

const css = read('src/styles/theme.css');
const light = vars((css.match(/:root\s*\{([^}]*)\}/) || [])[1] || '');
const dark = vars((css.match(/:root\.dark,\s*:root\[data-theme="dark"\]\s*\{([^}]*)\}/) || [])[1] || '');
assert.ok(Object.keys(light).length >= 15, 'thiếu token chế độ sáng');
assert.ok(Object.keys(dark).length >= 15, 'thiếu token chế độ tối');
assert.equal(light['kpi-primary'].toUpperCase(), '#16A34A');
assert.equal(light['kpi-bg'].toUpperCase(), '#F0FDF4');
assert.equal(dark['kpi-bg'].toUpperCase(), '#052E16');

const pairs = (t) => [
  ['kpi-text', 'kpi-bg'], ['kpi-text', 'kpi-card'], ['kpi-text-muted', 'kpi-bg'],
  ['kpi-primary-text', 'kpi-card'], ['kpi-primary-text', 'kpi-bg'],
  ['kpi-on-primary', 'kpi-btn-bg'], ['kpi-on-primary', 'kpi-btn-hover'],
  ['kpi-on-accent', 'kpi-accent'], ['kpi-on-warn', 'kpi-warn'],
  ['kpi-danger', 'kpi-card'], ['kpi-danger', 'kpi-bg']
].map(([f, b]) => [t[f], t[b], f + ' trên ' + b]);
for (const [name, t] of [['sáng', light], ['tối', dark]]) {
  for (const [fg, bg, label] of pairs(t)) {
    assert.ok(fg && bg, 'thiếu token: ' + label + ' (' + name + ')');
    assert.ok(ratio(fg, bg) >= 4.5, label + ' (' + name + ') = ' + ratio(fg, bg).toFixed(2) + ' < 4.5');
  }
}
for (const k of ['kpi-header-from', 'kpi-header-to']) {
  assert.ok(ratio('#FFFFFF', light[k]) >= 4.5, 'chữ trắng trên ' + k + ' (sáng) chưa đạt 4.5');
  assert.ok(ratio('#FFFFFF', dark[k]) >= 4.5, 'chữ trắng trên ' + k + ' (tối) chưa đạt 4.5');
}

assert.match(css, /\.kpi-btn\s*\{[^}]*background:\s*var\(--kpi-btn-bg\)/, 'nút phải dùng --kpi-btn-bg');
assert.match(css, /@media \(min-width: 1024px\)\s*\{\s*\.kpi-btn\s*\{[^}]*min-height:\s*44px/, 'nút cao 44px từ 1024px');

const main = read('src/main.jsx');
const iCss = main.indexOf("import './index.css';");
const iTheme = main.indexOf("import './styles/theme.css';");
assert.ok(iCss >= 0 && iTheme > iCss, 'main.jsx phải nạp theme.css SAU index.css');

const tw = read('tailwind.config.js');
for (const v of ['--kpi-bg', '--kpi-card', '--kpi-text', '--kpi-btn-bg', '--kpi-danger']) {
  assert.ok(tw.includes('var(' + v + ')'), 'tailwind.config.js thiếu ánh xạ ' + v);
}

assert.ok(!/theme-color" content="#234280"/.test(read('index.html')), 'index.html còn theme-color xanh dương cũ');

console.log('PASS');
