// YÊU CẦU (KPI2): trước khi chuyển cụm file khung cũ sang _file_cu, không file nào ngoài cụm cũ còn import chúng. KPI2-MARK:35
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { findBlockers, OLD_FILES } from '../scripts/clean-old.js';

const root = fileURLToPath(new URL('../', import.meta.url));

test('danh sách cụm cũ có App.jsx và contexts/AuthContext.jsx', () => {
  assert.ok(OLD_FILES.includes('src/App.jsx'));
  assert.ok(OLD_FILES.includes('src/contexts/AuthContext.jsx'));
});

test('không file nào ngoài cụm cũ import cụm cũ', () => {
  const blockers = findBlockers(root);
  assert.deepEqual(blockers, [], 'Còn nơi đang dùng:\n' + blockers.join('\n'));
});
