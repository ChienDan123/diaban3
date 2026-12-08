// YÊU CẦU (KPI2): file do công cụ ghi phải bắt đầu bằng dòng chú thích, không lẫn chữ giải thích; không lộ mật khẩu/khóa. KPI2-MARK:16
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const exists = (rel) => fs.existsSync(path.join(root, rel));
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

function walk(dir, out = []) {
  const full = path.join(root, dir);
  if (!fs.existsSync(full)) return out;
  for (const name of fs.readdirSync(full)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const rel = path.join(dir, name);
    if (fs.statSync(path.join(root, rel)).isDirectory()) walk(rel, out);
    else out.push(rel);
  }
  return out;
}

let failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log("ok   - " + name);
  } catch (e) {
    failed++;
    console.log("FAIL - " + name + "\n       " + e.message);
  }
}

const MUST_START_WITH_COMMENT = [
  "src/lib/planner.js",
  "tests/planner.test.js",
  "tests/kpi2-theme.test.js",
  "tests/kpi2-files.test.js",
  "supabase/functions/bootstrap-admin/index.ts",
  "supabase/functions/change-username/index.ts",
  "supabase/functions/admin-manage-user/index.ts",
];

test("file mới bắt đầu bằng dòng chú thích YÊU CẦU (KPI2), không lẫn chữ thừa", () => {
  for (const rel of MUST_START_WITH_COMMENT) {
    assert.ok(exists(rel), "thiếu file " + rel);
    const first = read(rel).replace(/^\uFEFF/, "").split(/\r?\n/)[0];
    assert.match(first, /^\/\/ YÊU CẦU \(KPI2\):.*KPI2-MARK:\d+/, rel + " dòng 1: " + first);
  }
});

test("không file nào chứa dòng khung mã ``` do dán nhầm", () => {
  for (const rel of MUST_START_WITH_COMMENT) {
    assert.ok(!/^```/m.test(read(rel)), rel + " còn dòng ```");
  }
});

test("không có mật khẩu khởi tạo trong supabase, docs, src, scripts", () => {
  const files = [...walk("supabase"), ...walk("docs"), ...walk("src"), ...walk("scripts")];
  for (const rel of files) {
    if (!/\.(js|jsx|ts|tsx|sql|md|json|mjs)$/.test(rel)) continue;
    assert.ok(!/Admin123/i.test(read(rel)), rel + " chứa mật khẩu khởi tạo");
  }
});

test("mã giao diện trong src không chứa khóa dịch vụ", () => {
  for (const rel of walk("src")) {
    if (!/\.(js|jsx)$/.test(rel)) continue;
    assert.ok(!/service_role/i.test(read(rel)), rel + " nhắc tới khóa dịch vụ");
  }
});

if (failed > 0) {
  console.log("FAIL: " + failed + " test lỗi");
  process.exit(1);
}
console.log("PASS");
