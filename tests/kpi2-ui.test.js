// YÊU CẦU (KPI2): kiểm Layout, trang Hôm nay, in A4, manifest dùng đúng bảng màu xanh lá. KPI2-MARK:69
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

const layout = read('src/components/Layout.jsx');
assert.ok(layout.includes('dark:bg-night'), 'Layout: chế độ tối phải dùng nền night (#052E16)');
assert.ok(!layout.includes('dark:bg-slate-900'), 'Layout: còn nền tối slate-900 cũ');
assert.ok(layout.includes('kpi-header-gradient'), 'Layout: thiếu dải tiêu đề chuyển sắc');
assert.match(layout, /aria-label=\{`Cảnh báo: \$\{alertCount\} việc`\}/, 'Layout: chuông cảnh báo phải còn nguyên');

const hom = read('src/pages/HomNay.jsx');
assert.match(hom, /import \{ getGreeting \} from '\.\.\/lib\/greeting\.js';/, 'HomNay: thiếu import getGreeting');
assert.match(hom, /getGreeting\(new Date\(\), profile\?\.full_name, buckets\.overdue\.length \+ buckets\.dueToday\.length\)/, 'HomNay: chưa gọi lời chào với số việc hôm nay');
assert.ok(!hom.includes('Xin chào, {profile'), 'HomNay: còn lời chào cũ');

const css = read('src/index.css');
const print = (css.match(/@media print\s*\{[\s\S]*?\n\}/) || [''])[0];
assert.ok(print.includes('.kpi-header-gradient'), 'index.css: in A4 phải ẩn dải tiêu đề');

const vite = read('vite.config.js');
assert.match(vite, /theme_color:\s*'#15803D'/, 'vite.config.js: theme_color phải là #15803D');
assert.match(vite, /background_color:\s*'#F0FDF4'/, 'vite.config.js: background_color phải là #F0FDF4');
assert.ok(!vite.includes('#234280'), 'vite.config.js: còn màu xanh dương cũ');

const html = read('index.html');
assert.match(html, /theme-color" content="#15803D"/, 'index.html: theme-color phải là #15803D');
assert.ok(html.includes('KPI2-MARK:69'), 'index.html: thiếu marker KPI2-MARK:69');

// YÊU CẦU (KPI2): thẻ kế hoạch hôm nay có thanh tiến độ, câu động viên, huy hiệu; giữ cảnh báo không mật. KPI2-MARK:69
const plan = read('src/components/TodayPlan.jsx');
assert.match(plan, /import \{ getEncouragement, getBadges, scheduleToInfo \} from '\.\.\/lib\/greeting\.js';/, 'TodayPlan: thiếu import greeting');
assert.ok(plan.includes('kpi-progress-fill'), 'TodayPlan: thanh tiến độ phải dùng kpi-progress-fill');
assert.ok(plan.includes('role="progressbar"'), 'TodayPlan: thanh tiến độ thiếu role progressbar');
assert.ok(plan.includes('getEncouragement(info)'), 'TodayPlan: chưa hiện câu động viên');
assert.ok(plan.includes('getBadges(info)') && plan.includes('kpi-badge'), 'TodayPlan: chưa hiện huy hiệu');
assert.ok(plan.includes("Chỉ nhập nội dung không mật."), 'TodayPlan: mất cảnh báo nội dung không mật');
assert.ok(plan.includes('aria-label="Số lượng báo cáo"') && plan.includes('aria-label="Ghi chú báo cáo"'), 'TodayPlan: mất nhãn ô nhập');
assert.ok(!plan.includes('dark:bg-slate-900'), 'TodayPlan: còn nền tối slate-900 cũ');

console.log('PASS');
