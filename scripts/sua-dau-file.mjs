// YÊU CẦU (KPI2): gỡ dòng thừa của công cụ vá bị ghi vào đầu file. KPI2-MARK:15
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function stripWrapper(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  if (!/^\([^)]*file mới[^)]*\)\s*$/.test(lines[0])) return text;
  let i = 1;
  while (i < lines.length && !lines[i].trim()) i++;
  if (!/^THAY BẰNG:\s*$/.test(lines[i] || '')) return text;
  i++;
  while (i < lines.length && !lines[i].trim()) i++;
  const open = /^(`{3,})\w*\s*$/.exec(lines[i] || '');
  if (!open) return text;
  const body = lines.slice(i + 1);
  let end = body.length - 1;
  while (end >= 0 && !body[end].trim()) end--;
  const count = body.filter((l) => l.trim() === open[1]).length;
  if (end >= 0 && body[end].trim() === open[1] && count % 2 === 1) body.splice(end, 1);
  return body.join(text.includes('\r\n') ? '\r\n' : '\n');
}

export function findBroken(dirs = ['src', 'tests', 'supabase', 'docs']) {
  const out = [];
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(js|jsx|mjs|ts|sql|md)$/.test(e.name)) {
        const text = readFileSync(p, 'utf8');
        if (stripWrapper(text) !== text) out.push(p);
      }
    }
  };
  dirs.filter((d) => existsSync(d)).forEach(walk);
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const files = findBroken();
  for (const p of files) {
    const text = readFileSync(p, 'utf8');
    writeFileSync(p + '.bak', text);
    writeFileSync(p, stripWrapper(text));
    console.log('Đã sửa: ' + p);
  }
  console.log('Tổng số file đã sửa: ' + files.length);
}
