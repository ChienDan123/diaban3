// YÊU CẦU (KPI2): kiểm hàm làm sạch chữ thừa ở đầu file bằng dữ liệu GIẢ. KPI2-MARK:17
import assert from 'node:assert/strict';
import { cleanText } from '../scripts/fix-kpi2-head.js';

const FENCE3 = '`'.repeat(3);
const FENCE5 = '`'.repeat(5);

// 1) file sạch: không đụng
const clean = '// YÊU CẦU (KPI2): a KPI2-MARK:1\nconst a = 1;\n';
assert.deepEqual(cleanText(clean), { changed: false, text: clean, reason: 'sạch' });

// 2) file code lẫn chữ thừa ở đầu và hàng rào ở cuối
const dirtyJs = ['(để trống, file mới)', '', 'THAY BẰNG:', '', FENCE3 + 'js', '// YÊU CẦU (KPI2): a KPI2-MARK:1', 'const a = 1;', FENCE3, ''].join('\n');
const r1 = cleanText(dirtyJs);
assert.equal(r1.changed, true);
assert.equal(r1.text, '// YÊU CẦU (KPI2): a KPI2-MARK:1\nconst a = 1;\n');

// 3) kiểu chữ "(file mới, không có đoạn cũ)" và dòng marker của nhánh NC
const dirtyJsx = ['(file mới, không có đoạn cũ)', '', 'THAY BẰNG:', '', FENCE3 + 'jsx', '// YÊU CẦU (NC): b NC-MARK:2', 'export default 1;', FENCE3].join('\n');
assert.equal(cleanText(dirtyJsx).text, '// YÊU CẦU (NC): b NC-MARK:2\nexport default 1;\n');

// 4) markdown: bỏ hàng rào 5 dấu ở cuối nhưng giữ hàng rào 3 dấu bên trong
const dirtyMd = ['(để trống, file mới)', '', 'THAY BẰNG:', '', FENCE5 + 'markdown', '<!-- YÊU CẦU (KPI2): x KPI2-MARK:70 -->', '# Tiêu đề', '', FENCE3, 'lệnh', FENCE3, FENCE5, ''].join('\n');
const r4 = cleanText(dirtyMd, true);
assert.equal(r4.changed, true);
assert.ok(r4.text.startsWith('<!-- YÊU CẦU (KPI2)'));
assert.ok(r4.text.trimEnd().endsWith(FENCE3), 'phải giữ hàng rào 3 dấu bên trong');
assert.ok(!r4.text.includes(FENCE5));

// 5) có chữ thừa nhưng không thấy marker: không sửa, báo xem tay
const noMark = '(để trống, file mới)\nconst a = 1;\n';
const r5 = cleanText(noMark);
assert.equal(r5.changed, false);
assert.match(r5.reason, /không thấy dòng marker/);

console.log('PASS');
