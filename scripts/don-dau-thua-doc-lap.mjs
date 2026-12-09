(trống, file mới)

THAY BẰNG:

```js
// YÊU CẦU (KPI2): dọn chữ thừa ở đầu file, tự đứng một mình, không phụ thuộc file khác. KPI2-MARK:19
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const MARKER = /^\s*(?:\/\/|\/\*|--|<!--|#)\s*YÊU CẦU \([A-Z0-9]+\):.*-MARK:\d+/;
const JUNK_START = /^\s*(?:Dán|\(trống|\(để trống|THAY BẰNG|TÌM:|HÀM MỚI|FILE MỚI|File mới|=== File:|`{3,})/;
const OPEN_FENCE = /^\s*(`{3,})[\w-]*\s*$/;
const CLOSE_FENCE = /^\s*(`{3,})\s*$/;
const EXT = new Set(['.js', '.jsx', '.mjs', '.ts', '.tsx', '.md', '.sql', '.css']);
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', '.sao-luu-dau-thua']);

// Trả về null nếu file sạch; ngược lại {text, dauBo, duoiBo}.
export function tinhSua(text) {
  let bom = '';
  let body = text;
  if (body.charCodeAt(0) === 0xfeff) { bom = '\ufeff'; body = body.slice(1); }
  const eol = body.includes('\r\n') ? '\r\n' : '\n';
  const lines = body.split(/\r?\n/);
  let first = 0;
  while (first < lines.length && lines[first].trim() === '') first++;
  if (first >= lines.length) return null;
  if (MARKER.test(lines[first])) return null;
  if (!JUNK_START.test(lines[first])) return null;
  const limit = Math.min(lines.length, 30);
  let m = -1;
  for (let i = first; i < limit; i++) {
    if (MARKER.test(lines[i])) { m = i; break; }
  }
  if (m < 0) return null;
  let fence = 0;
  for (let i = first; i < m; i++) {
    const f = OPEN_FENCE.exec(lines[i]);
    if (f) fence = f[1].length;
  }
  let end = lines.length;
  let changed = true;
  while (changed) {
    changed = false;
    while (end > m + 1 && lines[end - 1].trim() === '') { end--; changed = true; }
    if (end > m + 1) {
      const last = lines[end - 1];
      if (/^\s*HOÀN TÁC:/.test(last)) { end--; changed = true; continue; }
      const f = CLOSE_FENCE.exec(last);
      if (fence && f && f[1].length === fence) { end--; fence = 0; changed = true; }
    }
  }
  const out = lines.slice(m, end).join(eol) + eol;
  return { text: bom + out, dauBo: m, duoiBo: lines.length - end };
}

function duyet(dir, goc, ra) {
  for (const ten of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ten.name);
    if (ten.isDirectory()) {
      if (!SKIP_DIRS.has(ten.name)) duyet(p, goc, ra);
    } else if (EXT.has(path.extname(ten.name))) {
      ra.push(path.relative(goc, p));
    }
  }
}

// ghi = false: chỉ liệt kê. ghi = true: sao lưu rồi ghi đè.
export function quet(goc, { ghi = false } = {}) {
  const ds = [];
  duyet(goc, goc, ds);
  const ketQua = [];
  const dau = new Date().toISOString().replace(/[:.]/g, '-');
  for (const rel of ds) {
    const full = path.join(goc, rel);
    const cu = fs.readFileSync(full, 'utf8');
    const r = tinhSua(cu);
    if (!r) continue;
    if (ghi) {
      const bak = path.join(goc, '.sao-luu-dau-thua', dau, rel);
      fs.mkdirSync(path.dirname(bak), { recursive: true });
      fs.writeFileSync(bak, cu);
      fs.writeFileSync(full, r.text);
    }
    ketQua.push({ rel, dauBo: r.dauBo, duoiBo: r.duoiBo });
  }
  return ketQua;
}

const chayTrucTiep = process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (chayTrucTiep) {
  const ghi = process.argv.includes('--ghi');
  const goc = process.cwd();
  const kq = quet(goc, { ghi });
  for (const k of kq) {
    console.log(`${ghi ? 'ĐÃ SỬA' : 'SẼ SỬA'}: ${k.rel} (bỏ ${k.dauBo} dòng đầu, ${k.duoiBo} dòng cuối)`);
  }
  if (kq.length === 0) console.log('Không còn file lẫn chữ thừa ở đầu.');
  else if (ghi) console.log(`Đã dọn ${kq.length} file. Bản gốc nằm trong .sao-luu-dau-thua`);
  else console.log(`Cần dọn ${kq.length} file. Chưa ghi gì. Chạy lại với --ghi để dọn.`);
}
