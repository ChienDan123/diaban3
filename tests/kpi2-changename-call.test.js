// YÊU CẦU (KPI2): giao diện gọi change-username đúng tên trường mà Edge Function đọc; đọc mã nguồn, không gọi mạng. KPI2-MARK:38
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (p) => readFileSync(root + p, 'utf8').replace(/\r\n/g, '\n');

test('ncdata gửi new_username cho change-username', () => {
  const s = read('src/lib/ncdata.js');
  assert.match(s, /invoke\('change-username',\s*\{\s*body:\s*\{\s*new_username:\s*username\s*\}\s*\}\)/);
});

test('Edge Function đọc đúng new_username', () => {
  assert.match(read('supabase/functions/change-username/index.ts'), /body\.new_username/);
});

test('authRules khớp server: dấu gạch ngang không hợp lệ, email app.invalid', async () => {
  const R = await import(new URL('../src/lib/authRules.js', import.meta.url).href);
  assert.equal(R.FAKE_EMAIL_DOMAIN, 'app.invalid');
  assert.equal(R.validateUsername('ab-cd').ok, false);
  assert.equal(R.validateUsername('ab.cd_1').ok, true);
});
