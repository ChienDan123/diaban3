// YÊU CẦU (KPI2): file có dòng thừa ở đầu được cắt sạch và giữ bản cũ; file sạch giữ nguyên; dữ liệu GIẢ. KPI2-MARK:15
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { repair } from '../scripts/sua-ngay.js';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sn-'));
fs.mkdirSync(path.join(root, 'src/lib'), { recursive: true });
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const good = '// YÊU CẦU (KPI2): mẫu KPI2-MARK:1\nexport const a = 1;\n';
const bad = '(để trống, file mới)\n\nTHAY BẰNG:\n' + '`'.repeat(3) + 'js\n' + good + '`'.repeat(3) + '\n';
fs.writeFileSync(path.join(root, 'src/lib/hong.js'), bad, 'utf8');
fs.writeFileSync(path.join(root, 'src/lib/sach.js'), good, 'utf8');

repair({ root, backupRoot: path.join(root, 'khong-co'), log: () => {} });
assert.equal(read('src/lib/hong.js'), good);
assert.equal(read('src/lib/sach.js'), good);
assert.equal(read('_truoc_khoi_phuc/src/lib/hong.js'), bad);

fs.rmSync(root, { recursive: true, force: true });
console.log('PASS');
