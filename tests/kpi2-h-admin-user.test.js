// YÊU CẦU (KPI2): phần KPI2 của README phải hướng dẫn triển khai mọi Edge Function mà lớp dữ liệu đang gọi. KPI2-MARK:78
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const names = [...read('src/lib/ncdata.js').matchAll(/functions\.invoke\('([\w-]+)'/g)].map((m) => m[1]);
const readme = read('README.md');
const kpi2 = readme.slice(readme.indexOf('KPI2-MARK:73'));
assert.ok(names.includes('admin-user'));
for (const n of names) assert.ok(kpi2.includes('`' + n + '`'), 'README phần KPI2 thiếu hàm ' + n);
console.log('PASS');
