// YÊU CẦU (KPI2): không file nào còn dòng thừa ở đầu. KPI2-MARK:17
import assert from 'node:assert/strict';
import { stripWrapper, findBroken } from '../scripts/sua-dau-file.mjs';

const fake = '(không có, file mới)\n\nTHAY BẰNG:\n```js\nconst a = 1;\n';
assert.equal(stripWrapper(fake), 'const a = 1;\n');
assert.equal(stripWrapper('const a = 1;\n'), 'const a = 1;\n');
const bad = findBroken();
assert.deepEqual(bad, [], 'Còn dòng thừa ở: ' + bad.join(', '));
console.log('PASS');
