(trống, file mới)

THAY BẰNG:

```js
// YÊU CẦU (KPI2): kiểm tra bộ dọn chữ thừa ở đầu file bằng dữ liệu giả. KPI2-MARK:19
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { tinhSua, quet } from '../scripts/don-dau-thua-doc-lap.mjs';

const F3 = '`'.repeat(3);
const F4 = '`'.repeat(4);
const ok = (ten) => console.log('ok - ' + ten);

{
  const src = ['Dán thành file mới. Dữ liệu giả.', '', F3 + 'jsx', '// YÊU CẦU (KPI2): giả KPI2-MARK:1', 'const a = 1;', F3, '', 'HOÀN TÁC: xoá file', ''].join('\r\n');
  const r = tinhSua(src);
  assert.equal(r.text, '// YÊU CẦU (KPI2): giả KPI2-MARK:1\r\nconst a = 1;\r\n');
  assert.equal(tinhSua(r.text), null);
  ok('rào 3 dấu, đuôi rào + HOÀN TÁC, giữ CRLF, chạy lại không đổi');
}
{
  const src = ['(trống, file mới)', '', 'THAY BẰNG:', '', F3 + 'sql', '-- YÊU CẦU (KPI2): giả KPI2-MARK:1', 'select 1;', F3].join('\n');
  assert.equal(tinhSua(src).text, '-- YÊU CẦU (KPI2): giả KPI2-MARK:1\nselect 1;\n');
  ok('đầu "(trống, file mới)" + THAY BẰNG + rào sql');
}
{
  const src = ['Dán thành file mới (giả).', '', F4 + 'md', '<!-- YÊU CẦU (KPI2): giả KPI2-MARK:70 -->', '# Tiêu đề', F3 + 'bash', 'npm test', F3, F4].join('\n');
  const r = tinhSua(src);
  assert.equal(r.text, ['<!-- YÊU CẦU (KPI2): giả KPI2-MARK:70 -->', '# Tiêu đề', F3 + 'bash', 'npm test', F3, ''].join('\n'));
  ok('rào ngoài 4 dấu, giữ khối 3 dấu bên trong');
}
{
  const sach = '// YÊU CẦU (KPI2): giả KPI2-MARK:1\nconst a = 1;\n';
  assert.equal(tinhSua(sach), null);
  const importTruoc = "import x from 'y';\n// YÊU CẦU (KPI2): giả KPI2-MARK:1\nconst a = 1;\n";
  assert.equal(tinhSua(importTruoc), null);
  const khongMarker = 'Dán thành file mới.\nconst a = 1;\n';
  assert.equal(tinhSua(khongMarker), null);
  ok('file sạch, file có import trước marker, file không có marker: không đụng');
}
{
  const goc = fs.mkdtempSync(path.join(os.tmpdir(), 'dauthua-'));
  const ghiFile = (rel, nd) => {
    const p = path.join(goc, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, nd);
  };
  const bi = ['Dán thành file mới.', '', F3 + 'js', '// YÊU CẦU (KPI2): giả KPI2-MARK:1', 'export const a = 1;', F3, ''].join('\n');
  ghiFile('src/a.js', bi);
  ghiFile('node_modules/x/b.js', bi);
  ghiFile('docs/c.md', bi);
  ghiFile('src/sach.js', '// YÊU CẦU (KPI2): giả KPI2-MARK:1\nexport const b = 2;\n');
  const xem = quet(goc);
  assert.deepEqual(xem.map((k) => k.rel.replace(/\\/g, '/')).sort(), ['docs/c.md', 'src/a.js']);
  assert.equal(fs.readFileSync(path.join(goc, 'src/a.js'), 'utf8'), bi);
  const ghi = quet(goc, { ghi: true });
  assert.equal(ghi.length, 2);
  assert.equal(fs.readFileSync(path.join(goc, 'src/a.js'), 'utf8'), '// YÊU CẦU (KPI2): giả KPI2-MARK:1\nexport const a = 1;\n');
  assert.equal(fs.readFileSync(path.join(goc, 'node_modules/x/b.js'), 'utf8'), bi);
  assert.equal(quet(goc).length, 0);
  assert.ok(fs.existsSync(path.join(goc, '.sao-luu-dau-thua')));
  ok('quét thư mục giả: chế độ xem không ghi, --ghi sửa và sao lưu, bỏ node_modules, chạy lại = 0');
}
console.log('PASS');
