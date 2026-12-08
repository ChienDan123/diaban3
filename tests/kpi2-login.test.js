// YÊU CẦU (KPI2): ghi nhớ đăng nhập, câu báo lỗi, TodayPlan không khai báo trùng. KPI2-MARK:36
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setRemember, createAuthStorage } from '../src/lib/sessionStore.js';
import { scheduleToInfo } from '../src/lib/greeting.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const fake = () => {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k)
  };
};

test('ghi nhớ thì lưu lâu dài, không ghi nhớ thì chỉ lưu trong thẻ', () => {
  const env = { localStorage: fake(), sessionStorage: fake() };
  const store = createAuthStorage(env);
  store.setItem('phien', 'a');
  assert.equal(env.localStorage.getItem('phien'), 'a');
  setRemember(false, env);
  store.setItem('phien', 'b');
  assert.equal(env.localStorage.getItem('phien'), null);
  assert.equal(env.sessionStorage.getItem('phien'), 'b');
  assert.equal(store.getItem('phien'), 'b');
  store.removeItem('phien');
  assert.equal(store.getItem('phien'), null);
});

test('đăng nhập đã nối', () => {
  assert.match(read('src/context/AuthContext.jsx'), /Tên đăng nhập hoặc mật khẩu không đúng/);
  assert.match(read('src/lib/supabase.js'), /storage: createAuthStorage\(\)/);
  assert.match(read('src/components/LoginForm.jsx'), /setRemember\(remember\);\s+await signInPassword/);
  assert.match(read('src/components/LoginForm.jsx'), /Ghi nhớ trên máy này/);
});

test('TodayPlan khai báo một lần và import đủ', () => {
  const s = read('src/components/TodayPlan.jsx');
  assert.equal((s.match(/const info\b/g) || []).length, 1);
  assert.equal((s.match(/from '\.\.\/lib\/greeting\.js'/g) || []).length, 1);
  assert.match(s, /import \{[^}]*\bscheduleToInfo\b[^}]*\} from '\.\.\/lib\/greeting\.js'/);
  assert.equal(typeof scheduleToInfo, 'function');
  assert.match(s, /role="progressbar"/);
});
