// YÊU CẦU (KPI): không dùng class màu không định nghĩa trong Tailwind KPI-MARK:18
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (name.endsWith('.jsx') || name.endsWith('.js')) out.push(p);
  }
  return out;
}

test('Không còn class bg-ok (không có trong tailwind.config)', () => {
  const files = walk('src');
  const bad = [];
  for (const f of files) {
    const code = readFileSync(f, 'utf8');
    if (code.includes('bg-ok')) bad.push(f);
  }
  assert.deepEqual(bad, [], 'Còn dùng bg-ok ở: ' + bad.join(', '));
});
