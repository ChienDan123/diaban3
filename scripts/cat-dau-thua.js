// YÊU CẦU (KPI2): dọn dòng giải thích và rào code lẫn ở đầu (và cuối) file do công cụ áp dụng bản vá chép nhầm; mặc định chỉ xem, thêm --ghi mới ghi. KPI2-MARK:19
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const EXT = new Set(['.js', '.jsx', '.mjs', '.ts', '.tsx', '.sql', '.md', '.css']);
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', '.vite', '_file_cu', '_lich_su_va']);
const MAX_BYTES = 2 * 1024 * 1024;

// Dòng đầu là lời giải thích của công cụ chứ không phải nội dung file.
const NOTE_FIRST = /^\((?:để )?trống|^\(file mới|^Dán (?:thành|vào) /i;
// Dòng đầu trông như mã nguồn thật.
const SOURCE_LIKE = /^(\/\/|\/\*|\*|--|<!--|#|@|<|\{|\}|\[|'use |"use |import |export |const |let |var |function |class |(?:create|alter|insert|select|drop|begin|do|with|set|grant|revoke|comment|update|delete)\b)/i;
const FENCE_OPEN = /^`{3,}[A-Za-z0-9_+-]*$/;

/** Làm sạch một chuỗi. Trả { changed, text, removed } (removed: các dòng đã bỏ). Chạy lại trên kết quả thì không đổi gì nữa. */
export function cleanText(input, ext = '.js') {
  const bom = input.charCodeAt(0) === 0xfeff ? '\ufeff' : '';
  const body = bom ? input.slice(1) : input;
  const eol = body.includes('\r\n') ? '\r\n' : '\n';
  const lines = body.split(/\r?\n/);
  const first = (lines[0] || '').trim();
  const limit = Math.min(lines.length, 8);

  let fenceIdx = -1;
  for (let i = 0; i < limit; i++) {
    if (FENCE_OPEN.test(lines[i].trim())) { fenceIdx = i; break; }
  }
  let dirty = NOTE_FIRST.test(first);
  if (!dirty && ext !== '.md' && first !== '' && fenceIdx > 0 && !SOURCE_LIKE.test(first)) dirty = true;
  if (!dirty) return { changed: false, text: input, removed: [] };

  let start;
  if (fenceIdx >= 0) {
    start = fenceIdx + 1;
  } else {
    let t = -1;
    for (let i = 0; i < limit; i++) {
      if (/^THAY BẰNG:?$/.test(lines[i].trim())) { t = i; break; }
    }
    start = t >= 0 ? t + 1 : 1;
    while (start < lines.length && lines[start].trim() === '') start++;
  }

  // Cuối file: bỏ dòng trống, dòng "HOÀN TÁC..." và rào đóng nếu rào mở/đóng trong thân bị lẻ.
  let k = lines.length;
  const tailBlank = () => { while (k > start && (lines[k - 1].trim() === '' || /^HOÀN TÁC/.test(lines[k - 1].trim()))) k--; };
  tailBlank();
  if (fenceIdx >= 0) {
    const fence = lines[fenceIdx].trim().match(/^`+/)[0];
    let n = 0;
    for (let i = start; i < k; i++) if (lines[i].trim() === fence) n++;
    if (n % 2 === 1 && lines[k - 1].trim() === fence) { k--; tailBlank(); }
  }

  const kept = lines.slice(start, k);
  const removed = lines.slice(0, start).concat(lines.slice(k)).filter((l) => l.trim() !== '');
  return { changed: true, text: bom + kept.join(eol) + eol, removed };
}

function* walk(dir) {
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name)) yield* walk(path.join(dir, e.name));
    } else if (e.isFile() && EXT.has(path.extname(e.name).toLowerCase())) {
      yield path.join(dir, e.name);
    }
  }
}

/** Quét cả thư mục. write=true thì ghi đè file bẩn bằng bản sạch. */
export function scanDir(root, { write = false } = {}) {
  const out = [];
  for (const file of walk(root)) {
    let st;
    try { st = fs.statSync(file); } catch { continue; }
    if (st.size > MAX_BYTES) continue;
    const text = fs.readFileSync(file, 'utf8');
    const r = cleanText(text, path.extname(file).toLowerCase());
    if (!r.changed) continue;
    if (write) fs.writeFileSync(file, r.text, 'utf8');
    out.push({ file: path.relative(root, file), removed: r.removed });
  }
  return out;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const write = process.argv.includes('--ghi');
  const rootArg = process.argv.find((a) => a.startsWith('--goc='));
  const root = rootArg ? path.resolve(rootArg.slice(6)) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const found = scanDir(root, { write });
  for (const f of found) {
    console.log((write ? '[ĐÃ SỬA] ' : '[LẪN CHỮ THỪA] ') + f.file);
    for (const l of f.removed.slice(0, 5)) console.log('    bỏ: ' + l.slice(0, 80));
  }
  const left = write ? scanDir(root, { write: false }) : found;
  if (left.length === 0) {
    console.log(write ? `PASS: đã dọn ${found.length} file, không còn file lẫn chữ thừa.` : 'PASS: không file nào lẫn chữ thừa ở đầu.');
  } else {
    console.log(`FAIL: còn ${left.length} file lẫn chữ thừa. ` + (write ? 'Gửi danh sách trên cho AI.' : 'Chạy lại: node scripts/cat-dau-thua.js --ghi'));
    process.exitCode = 1;
  }
}
