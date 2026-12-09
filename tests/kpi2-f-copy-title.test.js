// YÊU CẦU (KPI2): sao chép kế hoạch kỳ trước mang theo tiêu đề, không đè tiêu đề đã có; dữ liệu GIẢ. KPI2-MARK:59
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/lib/ncdata.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const body = /export (async function copyPreviousPlan[\s\S]*?\n\})\n/.exec(src)[1];

async function run(prevTitle, curTitle) {
  const calls = [];
  const deps = {
    previousRange: () => ({ start: 'truoc' }),
    findPlan: async () => ({ id: 'p1', title: prevTitle }),
    ensurePlan: async () => ({ id: 'p2', title: curTitle }),
    setPlanTitle: async (owner, type, range, title) => calls.push(title),
    listPlanItems: async () => [],
    addPlanEntry: async () => {},
    shiftDeadline: () => null,
  };
  const copy = new Function(...Object.keys(deps), 'return ' + body)(...Object.values(deps));
  await copy({ ownerId: 'u', type: 'week', range: { start: 'nay' } });
  return calls;
}

assert.deepEqual(await run('Kế hoạch mẫu', null), ['Kế hoạch mẫu']);
assert.deepEqual(await run('Kế hoạch mẫu', 'Đã đặt'), []);
assert.deepEqual(await run(null, null), []);
console.log('PASS');
