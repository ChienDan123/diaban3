// YÊU CẦU (KPI2): tìm trong thư mục sao lưu bản mới nhất còn đúng với test của dự án rồi khôi phục; mặc định chỉ xem, thêm --ghi mới ghi. KPI2-MARK:75
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const exportsAll = (text, names) =>
  names.every((n) => new RegExp('export\\s+(?:async\\s+)?(?:function|const)\\s+' + n + '\\b').test(text));
const serves = (text, piece) => text.includes('Deno.serve') && text.includes(piece);

const GROUPS = [
  [
    { rel: 'src/lib/planner.js', ok: (t) => exportsAll(t, ['addDays', 'weekStartOf', 'listWorkDays', 'splitEven', 'distributeQuota', 'distributeWeek', 'buildMessage']) },
    { rel: 'tests/planner.test.js', ok: (t, file) => file.includes('planner.test') && t.includes('listWorkDays') },
  ],
  [
    { rel: 'supabase/functions/_shared/common.ts', ok: (t) => exportsAll(t, ['roleFields', 'profileRow', 'passwordProblem']) },
    { rel: 'supabase/functions/bootstrap-admin/index.ts', ok: (t) => serves(t, 'profileRow(data.user.id, "admin"') },
    { rel: 'supabase/functions/admin-manage-user/index.ts', ok: (t) => serves(t, 'profileRow(data.user.id, username, fields, fullName)') },
    { rel: 'supabase/functions/change-username/index.ts', ok: (t) => serves(t, 'update({ username: newName, email: usernameToEmail(newName) })') },
  ],
];

// Bỏ chữ thừa trước dòng mã đầu tiên và dòng rào còn sót ở cuối.
export function cleanCode(input) {
  const lines = String(input).replace(/^\uFEFF/, '').split(/\r?\n/);
  const start = lines.findIndex((l) => /^(\/\/|import )/.test(l));
  if (start < 0) return null;
  let end = lines.length;
  while (end > start && (lines[end - 1].trim() === '' || /^`{3,}\s*$/.test(lines[end - 1]))) end--;
  const body = lines.slice(start, end);
  if (body.some((l) => /^`{3}/.test(l))) return null;
  return body.join('\n') + '\n';
}

export function cleanReadme(input) {
  const lines = String(input).replace(/^\uFEFF/, '').split(/\r?\n/);
  if (lines[0].trim() !== '(không có, file mới)') return null;
  const start = lines.findIndex((l) => l.startsWith('<!-- YÊU CẦU'));
  return start < 0 ? null : lines.slice(start).join('\n');
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git') continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (/\.(js|ts)(\.[\w-]+)?$/.test(e.name) && fs.statSync(full).size < 500000) out.push(full);
  }
  return out;
}

export function restore({ backupRoot, projectRoot, write = false, log = console.log }) {
  // Tên thư mục sao lưu dạng ngày_giờ nên xếp ngược là mới nhất trước.
  const files = walk(backupRoot).sort((a, b) => path.relative(backupRoot, b).localeCompare(path.relative(backupRoot, a)));
  const result = { found: {}, written: [], missing: [] };
  for (const group of GROUPS) {
    const picks = [];
    for (const target of group) {
      let pick = null;
      for (const file of files) {
        const text = cleanCode(fs.readFileSync(file, 'utf8'));
        if (text && target.ok(text, path.basename(file))) {
          pick = { rel: target.rel, file, text };
          break;
        }
      }
      if (pick) {
        picks.push(pick);
        result.found[target.rel] = pick.file;
        log('TÌM THẤY  ' + target.rel + '  <-  ' + pick.file);
      } else {
        result.missing.push(target.rel);
        log('KHÔNG THẤY ' + target.rel);
      }
    }
    if (!write || picks.length !== group.length) continue;
    for (const p of picks) {
      const dest = path.join(projectRoot, p.rel);
      if (fs.existsSync(dest)) {
        const keep = path.join(projectRoot, '_truoc_khoi_phuc', p.rel);
        fs.mkdirSync(path.dirname(keep), { recursive: true });
        if (!fs.existsSync(keep)) fs.copyFileSync(dest, keep);
      }
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, p.text, 'utf8');
      result.written.push(p.rel);
      log('ĐÃ KHÔI PHỤC ' + p.rel);
    }
  }
  const readme = path.join(projectRoot, 'supabase/functions/README-functions.md');
  if (write && fs.existsSync(readme)) {
    const text = cleanReadme(fs.readFileSync(readme, 'utf8'));
    if (text !== null) {
      fs.writeFileSync(readme, text, 'utf8');
      log('ĐÃ CẮT chữ thừa đầu supabase/functions/README-functions.md');
    }
  }
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const backupRoot = args.find((a) => !a.startsWith('--'));
  if (!backupRoot || !fs.existsSync(backupRoot)) {
    console.log('Cách dùng: node scripts/khoi-phuc-ban-cu.js "đường dẫn thư mục _sao_luu" [--ghi]');
    process.exit(1);
  }
  const write = args.includes('--ghi');
  const r = restore({ backupRoot, projectRoot: process.cwd(), write });
  console.log(write ? 'XONG: đã ghi ' + r.written.length + ' file.' : 'CHỈ XEM: chưa ghi gì. Thêm --ghi để khôi phục.');
}
