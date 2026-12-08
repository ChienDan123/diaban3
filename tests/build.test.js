// YÊU CẦU (KPI): build thật bằng Vite để bắt lỗi import và cú pháp KPI-MARK:9
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

// YÊU CẦU (KPI): tự cài thư viện nếu thiếu, build thử với khóa giả KPI-MARK:9
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const FAKE_URL = 'https://kiem-tra-gia.supabase.co';
const FAKE_KEY = 'khoa-gia-chi-de-kiem-tra';

test('ứng dụng build được và nhận khóa Supabase', async () => {
  // YÊU CẦU (KPI): báo rõ khi chưa cài thư viện KPI-MARK:80
  assert.ok(existsSync(resolve(root, 'node_modules/vite/package.json')), 'Chưa cài thư viện: chạy npm install trong thư mục dự án');
  process.chdir(root);
  process.env.VITE_SUPABASE_URL = FAKE_URL;
  process.env.VITE_SUPABASE_ANON_KEY = FAKE_KEY;
  const outDir = mkdtempSync(join(tmpdir(), 'kpi-build-'));
  try {
    const { build } = await import('vite');
    await build({ root, logLevel: 'error', build: { outDir, emptyOutDir: true } });
    assert.ok(existsSync(join(outDir, 'index.html')), 'Thiếu index.html sau khi build');
    const assets = join(outDir, 'assets');
    const code = readdirSync(assets)
      .filter((name) => name.endsWith('.js'))
      .map((name) => readFileSync(join(assets, name), 'utf8'))
      .join('\n');
    assert.ok(code.includes(FAKE_URL), 'Bản build không nhận VITE_SUPABASE_URL');
    assert.ok(code.includes(FAKE_KEY), 'Bản build không nhận VITE_SUPABASE_ANON_KEY');
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});
