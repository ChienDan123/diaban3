// YÊU CẦU (KPI2): kiểm công cụ dọn chữ thừa ở đầu file bằng dữ liệu GIẢ, rồi khẳng định cả dự án không còn file lẫn chữ thừa. KPI2-MARK:18
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanText, scanDir } from '../scripts/cat-dau-thua.js';

const F3 = '`'.repeat(3);
const F5 = '`'.repeat(5);
let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('ok - ' + name);
  } catch (e) {
    console.error('FAIL - ' + name);
    console.error(e.message);
    process.exitCode = 1;
  }
}

const CLEAN_JS = '// YÊU CẦU (KPI2): a KPI2-MARK:1\nconst a = 1;\nexport default a;\n';

test('đầu 5 dòng "(trống, file mới)" + rào, đuôi rào và HOÀN TÁC', () => {
  const dirty = ['(trống, file mới)', '', 'THAY BẰNG:', '', F3 + 'js', '// YÊU CẦU (KPI2): a KPI2-MARK:1', 'const a = 1;', 'export default a;', F3, '', 'HOÀN TÁC: xóa file.', ''].join('\n');
  const r = cleanText(dirty, '.js');
  assert.equal(r.changed, true);
  assert.equal(r.text, CLEAN_JS);
});

test('đầu "Dán thành file mới." + dòng trống + rào, không có đuôi thừa', () => {
  const dirty = ['Dán thành file mới. `x` do nơi gọi tính.', '', F3 + 'jsx', '// YÊU CẦU (KPI2): a KPI2-MARK:1', 'const a = 1;', 'export default a;', ''].join('\n');
  const r = cleanText(dirty, '.jsx');
  assert.equal(r.text, CLEAN_JS);
});

test('đầu "(để trống, file mới)" không có rào: cắt tới sau THAY BẰNG', () => {
  const dirty = ['(để trống, file mới)', '', 'THAY BẰNG:', '', '// YÊU CẦU (KPI2): a KPI2-MARK:1', 'const a = 1;', 'export default a;', ''].join('\n');
  assert.equal(cleanText(dirty, '.js').text, CLEAN_JS);
});

test('markdown rào ngoài 5 dấu, bên trong có khối 3 dấu cân bằng: giữ khối trong, bỏ rào ngoài', () => {
  const inner = ['<!-- YÊU CẦU (KPI2): x KPI2-MARK:70 -->', '# Tiêu đề', '', F3, 'lệnh', F3, ''].join('\n');
  const dirty = ['(trống, file mới)', '', 'THAY BẰNG:', '', F5 + 'md', inner.trimEnd(), F5, ''].join('\n');
  assert.equal(cleanText(dirty, '.md').text, inner);
});

test('markdown rào ngoài 3 dấu, thân không có rào', () => {
  const dirty = ['(trống, file mới)', '', 'THAY BẰNG:', '', F3 + 'md', '# Tiêu đề', 'nội dung', F3, ''].join('\n');
  assert.equal(cleanText(dirty, '.md').text, '# Tiêu đề\nnội dung\n');
});

test('file sạch không bị đụng, chạy lại không đổi', () => {
  assert.equal(cleanText(CLEAN_JS, '.js').changed, false);
  const md = '# Tiêu đề\n\nVí dụ:\n\n' + F3 + '\nlệnh\n' + F3 + '\n';
  assert.equal(cleanText(md, '.md').changed, false);
  const dirty = ['(trống, file mới)', '', 'THAY BẰNG:', '', F3 + 'js', '// c KPI2-MARK:1', 'const a = 1;', F3, ''].join('\n');
  const once = cleanText(dirty, '.js');
  assert.equal(cleanText(once.text, '.js').changed, false);
});

test('mã thật có chuỗi 3 dấu ở thân không bị cắt nhầm', () => {
  const js = '// YÊU CẦU (KPI2): a KPI2-MARK:1\nconst s = [\n' + F3 + 'js\n' + F3 + '\n].join("");\n';
  assert.equal(cleanText(js, '.js').changed, false);
});

test('giữ kiểu xuống dòng CRLF', () => {
  const dirty = ['(trống, file mới)', '', 'THAY BẰNG:', '', F3 + 'js', '// c KPI2-MARK:1', 'const a = 1;', F3, ''].join('\r\n');
  const r = cleanText(dirty, '.js');
  assert.equal(r.text, '// c KPI2-MARK:1\r\nconst a = 1;\r\n');
  assert.ok(!r.text.includes('\r\r'));
});

test('quét thư mục giả: chế độ xem không ghi, chế độ ghi sửa, thư mục node_modules bị bỏ qua', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catdau-'));
  const dirty = ['(trống, file mới)', '', 'THAY BẰNG:', '', F3 + 'js', '// c KPI2-MARK:1', 'const a = 1;', F3, ''].join('\n');
  fs.mkdirSync(path.join(dir, 'sub'));
  fs.mkdirSync(path.join(dir, 'node_modules'));
  fs.writeFileSync(path.join(dir, 'a.js'), dirty);
  fs.writeFileSync(path.join(dir, 'sub', 'b.sql'), dirty.replace(F3 + 'js', F3 + 'sql'));
  fs.writeFileSync(path.join(dir, 'node_modules', 'c.js'), dirty);
  fs.writeFileSync(path.join(dir, 'd.md'), '# sạch\n');
  const view = scanDir(dir, { write: false });
  assert.equal(view.length, 2);
  assert.equal(fs.readFileSync(path.join(dir, 'a.js'), 'utf8'), dirty);
  scanDir(dir, { write: true });
  assert.equal(fs.readFileSync(path.join(dir, 'a.js'), 'utf8'), '// c KPI2-MARK:1\nconst a = 1;\n');
  assert.equal(fs.readFileSync(path.join(dir, 'sub', 'b.sql'), 'utf8'), '// c KPI2-MARK:1\nconst a = 1;\n');
  assert.equal(scanDir(dir, { write: false }).length, 0);
  assert.equal(fs.readFileSync(path.join(dir, 'node_modules', 'c.js'), 'utf8'), dirty);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('cả dự án không còn file lẫn chữ thừa ở đầu (FAIL trước khi dọn, PASS sau khi dọn)', () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const left = scanDir(root, { write: false }).map((f) => f.file);
  assert.deepEqual(left, [], 'Còn file lẫn chữ thừa: ' + left.join(', '));
});

console.log(process.exitCode ? 'FAIL' : 'PASS (' + passed + ' kiểm tra)');
