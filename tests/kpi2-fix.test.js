// YÊU CẦU (KPI2): dọn 2 file dán nhầm rồi kiểm, HomNay chỉ import getGreeting một lần. KPI2-MARK:24
import '../scripts/kpi2-clean.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('file mới bắt đầu bằng chú thích, không còn dòng khung mã', () => {
  for (const p of ['supabase/functions/_shared/common.ts', 'src/components/AccountSettings.jsx']) {
    assert.ok(read(p).startsWith('// YÊU CẦU'), p);
    assert.ok(!read(p).includes('`'.repeat(3)), p);
  }
});

test('HomNay import getGreeting đúng một lần', () => {
  const found = read('src/pages/HomNay.jsx').match(/import\s*\{[^}]*\bgetGreeting\b[^}]*\}/g) || [];
  assert.equal(found.length, 1);
});
