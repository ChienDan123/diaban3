// YÊU CẦU (KPI2): xóa chữ giải thích và dòng khung mã dán nhầm vào file mới, chạy lại nhiều lần được. KPI2-MARK:24
import { readFileSync, writeFileSync } from 'node:fs';

// YÊU CẦU (KPI2): gộp các dòng import greeting.js trùng nhau thành một. KPI2-MARK:58
const GREETING = /^import\s*\{([^}]*)\}\s*from\s*'\.\.\/lib\/greeting\.js';\s*$/;
for (const name of ['../src/pages/HomNay.jsx', '../src/components/TodayPlan.jsx']) {
  const file = new URL(name, import.meta.url);
  const text = readFileSync(file, 'utf8');
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  const found = lines.map((line, i) => [GREETING.exec(line), i]).filter(([m]) => m);
  if (!found.length) continue;
  const names = new Set(found.flatMap(([m]) => m[1].split(',').map((s) => s.trim()).filter(Boolean)));
  if (/\bscheduleToInfo\(/.test(text)) names.add('scheduleToInfo');
  const drop = new Set(found.slice(1).map(([, i]) => i));
  lines[found[0][1]] = `import { ${[...names].join(', ')} } from '../lib/greeting.js';`;
  const next = lines.filter((_, i) => !drop.has(i)).join(eol);
  if (next !== text) writeFileSync(file, next);
}

const fence = '`'.repeat(3);
for (const name of ['../supabase/functions/_shared/common.ts', '../src/components/AccountSettings.jsx']) {
  const file = new URL(name, import.meta.url);
  const text = readFileSync(file, 'utf8');
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const start = lines.findIndex((line) => line.startsWith('// YÊU CẦU'));
  if (start < 0) throw new Error('Không thấy dòng chú thích đầu file: ' + name);
  const end = lines.findIndex((line, i) => i > start && line.startsWith(fence));
  const next = lines.slice(start, end < 0 ? lines.length : end).join('\n').trimEnd() + '\n';
  if (next !== text) writeFileSync(file, next);
}
