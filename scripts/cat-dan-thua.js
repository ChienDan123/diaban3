(trống, file mới)

THAY BẰNG:

```js
// YÊU CẦU (KPI2): cắt dòng "Dán thành file mới" và hàng rào mã ở đầu/cuối 15 file bị chép nhầm; không có --ghi thì chỉ xem. KPI2-MARK:19
import fs from 'node:fs';

const FILES = [
  'docs/HUONG-DAN-KPI2.md',
  'src/components/LoginForm.jsx',
  'src/components/PasswordChangeForm.jsx',
  'src/components/ProgressRing.jsx',
  'src/components/QuotaCard.jsx',
  'src/components/UsernameChangeForm.jsx',
  'src/lib/authUtils.js',
  'src/lib/motivation.js',
  'src/lib/stats.js',
  'src/styles/kpi-theme.css',
  'supabase/migrations/002_auth_plans.sql',
  'supabase/tests/002_anon_block.sql',
  'tests/authUtils.test.js',
  'tests/motivation.test.js',
  'tests/stats.test.js',
];
const JUNK_FIRST = /^\s*Dán thành file mới/i;
const MARK_LINE = /^(\/\/|<!--|--|\/\*)\s*YÊU CẦU \((KPI2|KPI|NC)\):/;
const TAIL_JUNK = /^(`{3,}\s*|HOÀN TÁC:.*|\s*)$/;

export function cleanText(input) {
  const crlf = /\r\n/.test(input);
  const lines = String(input).replace(/^\uFEFF/, '').split(/\r?\n/);
  if (!JUNK_FIRST.test(lines[0])) return { changed: false, text: input, reason: 'sạch' };
  const idx = lines.findIndex((l) => MARK_LINE.test(l));
  if (idx < 0) return { changed: false, text: input, reason: 'không thấy dòng marker YÊU CẦU' };
  let end = lines.length;
  while (end > idx && TAIL_JUNK.test(lines[end - 1])) end--;
  const eol = crlf ? '\r\n' : '\n';
  return { changed: true, text: lines.slice(idx, end).join(eol) + eol, reason: 'đã cắt ' + idx + ' dòng thừa ở đầu' };
}

function main() {
  const write = process.argv.includes('--ghi');
  let manual = 0;
  for (const f of FILES) {
    if (!fs.existsSync(f)) { console.log('[BỎ QUA] ' + f + ' — không có file'); continue; }
    const r = cleanText(fs.readFileSync(f, 'utf8'));
    if (!r.changed && r.reason !== 'sạch') manual++;
    if (r.changed && write) fs.writeFileSync(f, r.text, 'utf8');
    console.log((r.changed ? (write ? '[ĐÃ SỬA] ' : '[SẼ SỬA] ') : '[GIỮ] ') + f + ' — ' + r.reason);
  }
  if (!write) console.log('Chưa ghi gì. Thêm --ghi để ghi.');
  if (manual) { console.log(manual + ' file cần sửa tay.'); process.exitCode = 1; }
}

if (process.argv[1] && process.argv[1].endsWith('cat-dan-thua.js')) main();
