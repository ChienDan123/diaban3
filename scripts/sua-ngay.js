// YÊU CẦU (KPI2): một lần chạy là khôi phục file bị ghi đè, cắt dòng thừa đầu file rồi tự kiểm tra. KPI2-MARK:14
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { restore } from './khoi-phuc-ban-cu.js';
import { cleanText } from './fix-kpi2-head.js';

const BACKUP = 'E:\\lam o nha\\Hoc Quang 2026\\Cong cu Nhon lam\\cong-cu-tong-hop 2 - Tiện ích\\_sao_luu';
const TESTS = ['tests/jsx-syntax.test.js', 'tests/planner.test.js', 'tests/kpi2-restore.test.js', 'tests/kpi2-heads.test.js'];

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (/\.(js|jsx|mjs|ts|tsx|md|sql)$/.test(e.name)) out.push(full);
  }
  return out;
}

export function repair({ root, backupRoot, log = console.log }) {
  if (fs.existsSync(backupRoot)) restore({ backupRoot, projectRoot: root, write: true, log });
  else log('KHÔNG THẤY thư mục sao lưu, bỏ qua bước khôi phục.');
  for (const dir of ['src', 'tests', 'supabase', 'docs', 'scripts']) {
    for (const full of walk(path.join(root, dir))) {
      const rel = path.relative(root, full).split(path.sep).join('/');
      const res = cleanText(fs.readFileSync(full, 'utf8'), rel.endsWith('.md'));
      if (res.changed) {
        const keep = path.join(root, '_truoc_khoi_phuc', rel);
        fs.mkdirSync(path.dirname(keep), { recursive: true });
        if (!fs.existsSync(keep)) fs.copyFileSync(full, keep);
        fs.writeFileSync(full, res.text, 'utf8');
        log('ĐÃ CẮT dòng thừa: ' + rel);
      } else if (res.reason !== 'sạch') {
        log('CẦN XEM TAY: ' + rel);
      }
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const lines = [];
  const log = (l) => {
    lines.push(l);
    console.log(l);
  };
  repair({ root: process.cwd(), backupRoot: BACKUP, log });
  for (const t of TESTS) {
    const r = spawnSync(process.execPath, [t], { encoding: 'utf8' });
    log((r.status === 0 ? 'ĐẠT  ' : 'LỖI  ') + t);
    if (r.status !== 0) lines.push(String(r.stdout + r.stderr).slice(0, 1500));
  }
  fs.writeFileSync('ket-qua-sua.txt', lines.join('\n') + '\n', 'utf8');
  console.log('Đã ghi kết quả vào ket-qua-sua.txt');
}
