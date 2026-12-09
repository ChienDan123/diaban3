// YÊU CẦU (KPI2): chạy công cụ dọn chữ thừa ở đầu file trên cả dự án. Không có --ghi thì chỉ liệt kê. KPI2-MARK:19
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanDir } from './cat-dau-thua.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const write = process.argv.includes('--ghi');
const list = scanDir(root, { write: write });

for (const f of list) {
  console.log((write ? 'Đã dọn: ' : 'Còn chữ thừa: ') + f.file);
}
if (list.length === 0) {
  console.log('Không có file nào lẫn chữ thừa.');
} else if (!write) {
  console.log('Chạy lại với --ghi để dọn: node scripts/chay-don-dau-thua.js --ghi');
}
