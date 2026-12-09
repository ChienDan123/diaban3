// YÊU CẦU (KPI2): công cụ khôi phục chọn đúng bản cũ, cắt chữ thừa, không ghi khi chỉ xem; dữ liệu GIẢ trong thư mục tạm. KPI2-MARK:76
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { restore, cleanReadme } from '../scripts/khoi-phuc-ban-cu.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kp-'));
const backupRoot = path.join(tmp, 'sao_luu');
const projectRoot = path.join(tmp, 'du_an');
const put = (root, rel, text) => {
  const full = path.join(root, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, text, 'utf8');
};
const read = (rel) => fs.readFileSync(path.join(projectRoot, rel), 'utf8');

const names = ['addDays', 'weekStartOf', 'listWorkDays', 'splitEven', 'distributeQuota', 'distributeWeek', 'buildMessage'];
const oldPlanner = '// bản cũ\n' + names.map((n) => 'export function ' + n + '() {}').join('\n') + '\n';
const fence = '`'.repeat(3);

put(backupRoot, '20260101_000000/src/lib/planner.js', 'câu thừa\n\n' + fence + 'js\n' + oldPlanner + fence + '\n');
put(backupRoot, '20260101_000000/tests/planner.test.js', '// test cũ\nlistWorkDays();\n');
put(backupRoot, '20260202_000000/src/lib/planner.js', '// bản ghi đè\nexport function buildWorkDays() {}\n');
put(projectRoot, 'src/lib/planner.js', '// hiện tại\n');

const quiet = () => {};
const view = restore({ backupRoot, projectRoot, log: quiet });
assert.equal(view.written.length, 0);
assert.equal(read('src/lib/planner.js'), '// hiện tại\n');

const done = restore({ backupRoot, projectRoot, write: true, log: quiet });
assert.deepEqual(done.written, ['src/lib/planner.js', 'tests/planner.test.js']);
assert.equal(read('src/lib/planner.js'), oldPlanner);
assert.equal(read('_truoc_khoi_phuc/src/lib/planner.js'), '// hiện tại\n');
assert.ok(done.missing.includes('supabase/functions/_shared/common.ts'));

assert.equal(cleanReadme('(không có, file mới)\n\nx\n<!-- YÊU CẦU a -->\nb'), '<!-- YÊU CẦU a -->\nb');
assert.equal(cleanReadme('<!-- YÊU CẦU a -->\nb'), null);

fs.rmSync(tmp, { recursive: true, force: true });
console.log('PASS');
