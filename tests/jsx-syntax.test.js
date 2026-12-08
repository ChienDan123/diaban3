// YÊU CẦU (KPI): kiểm cú pháp mọi file JS/JSX trong src; dùng esbuild nếu có, nếu không kiểm tra cân bằng ngoặc KPI-MARK:17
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

// Bỏ chuỗi, template, comment để đếm ngoặc chính xác.
function stripStringsAndComments(src) {
  let out = '';
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    const c2 = src[i + 1];
    if (c === '/' && c2 === '/') {
      while (i < n && src[i] !== '\n') i++;
      out += '\n';
      continue;
    }
    if (c === '/' && c2 === '*') {
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      const q = c;
      i++;
      while (i < n) {
        if (src[i] === '\\') { i += 2; continue; }
        if (src[i] === q) { i++; break; }
        i++;
      }
      out += ' ';
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

function checkBalanced(src) {
  const clean = stripStringsAndComments(src);
  const pairs = { ')': '(', ']': '[', '}': '{' };
  const stack = [];
  for (const ch of clean) {
    if (ch === '(' || ch === '[' || ch === '{') stack.push(ch);
    else if (ch === ')' || ch === ']' || ch === '}') {
      if (stack.pop() !== pairs[ch]) return false;
    }
  }
  return stack.length === 0;
}

test('Mọi file src/**/*.js(x) đều biên dịch được hoặc cân bằng ngoặc', async () => {
  const files = walk('src');
  assert.ok(files.length > 0, 'Không tìm thấy file nào trong src');
  let transformSync = null;
  try {
    ({ transformSync } = await import('esbuild'));
  } catch (e) {
    transformSync = null;
  }
  for (const f of files) {
    const code = readFileSync(f, 'utf8');
    if (transformSync) {
      assert.doesNotThrow(() => {
        transformSync(code, { loader: 'jsx', jsx: 'automatic', sourcefile: f, target: 'esnext', format: 'esm' });
      }, `Lỗi cú pháp ở ${f}`);
    } else {
      assert.ok(checkBalanced(code), `Ngoặc không cân bằng ở ${f}`);
    }
  }
});
