// YÊU CẦU (KPI2): chỉ XEM thư mục sao lưu còn bản cũ nào, ghi kết quả ra ket-qua-sao-luu.txt, không sửa mã. KPI2-MARK:79
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { restore } from '../scripts/khoi-phuc-ban-cu.js';

const backupRoot = 'E:\\lam o nha\\Hoc Quang 2026\\Cong cu Nhon lam\\cong-cu-tong-hop 2 - Tiện ích\\_sao_luu';
const lines = [];
if (fs.existsSync(backupRoot)) {
  const r = restore({ backupRoot, projectRoot: process.cwd(), write: false, log: (l) => lines.push(l) });
  assert.equal(r.written.length, 0);
} else {
  lines.push('Không thấy thư mục sao lưu: planner.js');
}
fs.writeFileSync('ket-qua-sao-luu.txt', lines.join('\n') + '\n', 'utf8');
console.log('PASS');
