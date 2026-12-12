// YÊU CẦU (KPI2): Dọn một lần chữ thừa đầu/cuối file bị dán nhầm ở 18 file; không có --ghi thì chỉ xem. KPI2-MARK:19
// Cách dùng:  node scripts/clean-all.mjs            (xem trước)
//             node scripts/clean-all.mjs --ghi      (ghi, sao lưu vào .sao-luu-dau-thua-clean/)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FILES = [
  'docs/HUONG-DAN-KPI2.md',
  'scripts/cat-dan-thua.js',
  'scripts/don-dau-thua-doc-lap.mjs',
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
  'tests/don-dau-thua-doc-lap.test.mjs',
  'tests/motivation.test.js',
  'tests/stats.test.js',
];

// YÊU CẦU (KPI2): quét cả dự án thay vì danh sách cố định để không sót file. KPI2-MARK:19
const SCAN_DIRS = ['src', 'tests', 'scripts', 'supabase', 'docs'];
const SCAN_EXT = new Set(['.js', '.jsx', '.mjs', '.ts', '.tsx', '.md', '.sql', '.css']);
const SKIP = new Set(['node_modules', '.git', 'dist', 'dev-dist', '.sao-luu-dau-thua', '.sao-luu-dau-thua-clean']);
function collect() {
  const out = new Set(FILES);
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name).split(path.sep).join('/');
      if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(p); }
      else if (SCAN_EXT.has(path.extname(e.name))) out.add(p);
    }
  };
  SCAN_DIRS.forEach(walk);
  return [...out];
}

const MARKER = /^\s*(\/\/|<!--|--|\/\*)\s*YÊU CẦU\s*\([A-Z0-9]+\):/;
// YÊU CẦU (KPI2): nhận đủ các dạng chữ thừa thật: "Dán thành file mới ...", "(file mới, ...)", "(trống, ...)". KPI2-MARK:19
const JUNK_BEFORE = /^\s*(Dán thành file mới.*|\((?:file mới|trống|để trống)[^)]*\)|THAY BẰNG:|TÌM:|HÀM MỚI|FILE MỚI|`{3,}[\w-]*|)\s*$/;
// YÊU CẦU (KPI2): đuôi file dán nhầm có thể là "HOÀN TÁC: <chữ>", không chỉ "HOÀN TÁC:" trống. KPI2-MARK:28
const JUNK_AFTER = /^\s*(HOÀN TÁC:.*|`{3,}|)\s*$/;

export function cleanFile(input) {
  const crlf = /\r\n/.test(input);
  const eol = crlf ? '\r\n' : '\n';
  const lines = String(input).replace(/^\uFEFF/, '').split(/\r?\n/);
  let mi = -1;
  for (let i = 0; i < Math.min(lines.length, 40); i++) {
    if (MARKER.test(lines[i])) { mi = i; break; }
  }
  if (mi <= 0) return { changed: false, text: input };
  for (let i = 0; i < mi; i++) {
    if (!JUNK_BEFORE.test(lines[i])) return { changed: false, text: input };
  }
  let end = lines.length;
  while (end > mi + 1 && JUNK_AFTER.test(lines[end - 1])) end--;
  const out = lines.slice(mi, end).join(eol) + eol;
  return { changed: true, text: out, removedTop: mi, removedBottom: lines.length - end };
}

const selfPath = fileURLToPath(import.meta.url);
const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(selfPath);
if (isMain) {
  const write = process.argv.includes('--ghi');
  let n = 0;
  for (const f of collect()) {
    if (!fs.existsSync(f)) { console.log('[BỎ QUA] ' + f + ' — không có file'); continue; }
    const cur = fs.readFileSync(f, 'utf8');
    const r = cleanFile(cur);
    if (!r.changed) { console.log('[GIỮ]   ' + f); continue; }
    n++;
    if (write) {
      const bak = path.join('.sao-luu-dau-thua-clean', f);
      fs.mkdirSync(path.dirname(bak), { recursive: true });
      fs.writeFileSync(bak, cur);
      fs.writeFileSync(f, r.text);
    }
    console.log((write ? '[ĐÃ SỬA] ' : '[SẼ SỬA] ') + f + ' — bỏ ' + r.removedTop + ' dòng đầu, ' + r.removedBottom + ' dòng cuối');
  }
  console.log(write ? `Đã sửa ${n} file.` : `Sẽ sửa ${n} file. Thêm --ghi để ghi.`);
}
