// YÊU CẦU (KPI2): cắt chữ thừa ở đầu file do công cụ chép nhầm dòng TÌM, quét cả dự án, chỉ đụng file có dòng 1 là "(để trống…)" hoặc "(file mới…)". KPI2-MARK:19
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const DIRS = ['src', 'tests', 'supabase', 'docs', 'scripts'];
const EXT = /\.(js|jsx|mjs|ts|tsx|md|sql)$/;
const JUNK_FIRST = /^\s*\((để trống|file mới)[^)]*\)\s*$/;
const MARK_LINE = /^(\/\/|<!--|--)\s*YÊU CẦU \((KPI2|KPI|NC)\):/;

/**
 * Làm sạch nội dung một file. Trả { changed, text, reason }.
 * Chỉ sửa khi dòng 1 là chữ thừa; cắt từ dòng marker YÊU CẦU đầu tiên, bỏ hàng rào mã còn sót ở cuối.
 */
export function cleanText(input, isMarkdown = false) {
  const lines = String(input).replace(/^\uFEFF/, '').split(/\r?\n/);
  if (!JUNK_FIRST.test(lines[0])) return { changed: false, text: input, reason: 'sạch' };
  const idx = lines.findIndex((l) => MARK_LINE.test(l));
  if (idx < 0) return { changed: false, text: input, reason: 'không thấy dòng marker YÊU CẦU' };
  const fence = isMarkdown ? /^`{5}\s*$/ : /^`{3,}\s*$/;
  let end = lines.length;
  while (end > idx && (lines[end - 1].trim() === '' || fence.test(lines[end - 1]))) end--;
  return { changed: true, text: lines.slice(idx, end).join('\n') + '\n', reason: 'đã cắt ' + idx + ' dòng thừa ở đầu' };
}

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full, out);
    else if (EXT.test(name)) out.push(full);
  }
  return out;
}

function main() {
  const root = process.cwd();
  let changed = 0;
  let manual = 0;
  for (const d of DIRS) {
    for (const full of walk(path.join(root, d))) {
      const rel = path.relative(root, full).split(path.sep).join('/');
      const res = cleanText(fs.readFileSync(full, 'utf8'), /\.md$/.test(rel));
      if (res.changed) {
        fs.writeFileSync(full, res.text, 'utf8');
        console.log('ĐÃ SỬA (' + res.reason + '): ' + rel);
        changed++;
      } else if (res.reason !== 'sạch') {
        console.log('CẦN XEM TAY (' + res.reason + '): ' + rel);
        manual++;
      }
    }
  }
  console.log('XONG: ' + changed + ' file đã sửa, ' + manual + ' file cần xem tay.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
