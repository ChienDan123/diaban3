// YÊU CẦU (KPI2): gợi ý kiểm tra hệ thống và README phải đúng luồng KPI2; dữ liệu GIẢ. KPI2-MARK:45
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildReport, reportText } from "../src/lib/syscheck.js";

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

const FAKE_DB = {
  tables: [],
  functions: [],
  columns: [],
  constraints: [],
  admin_count: 0,
  admin_must_change_password: false,
  realtime_tasks: true,
};
const rows = buildReport({
  env: { url: "x", key: "y" },
  reachable: true,
  session: true,
  ping: { ok: true },
  db: FAKE_DB,
  pings: [],
  health: null,
  address: "https://example.test/app/",
});
const text = reportText(rows);

test("chưa có admin: gợi ý bootstrap-admin, không gợi ý create-admin.mjs", () => {
  const row = rows.find((r) => r.label.startsWith("Có ít nhất một admin"));
  assert.ok(row, "thiếu dòng kiểm tra admin");
  assert.equal(row.status, "miss");
  assert.ok(row.fix.includes("bootstrap-admin"));
  assert.ok(!row.fix.includes("create-admin"));
});

test("Secret đúng tên ADMIN_BOOTSTRAP_PASSWORD, không còn ADMIN_INITIAL_PASSWORD", () => {
  const row = rows.find((r) => r.label.startsWith("Secrets của Edge Function"));
  assert.ok(row, "thiếu dòng Secrets");
  assert.ok(row.fix.includes("ADMIN_BOOTSTRAP_PASSWORD"));
  assert.ok(!text.includes("ADMIN_INITIAL_PASSWORD"));
});

test("báo cáo xuất ra văn bản không chứa khóa dịch vụ hay mật khẩu mẫu", () => {
  assert.ok(!/service_role/i.test(text));
  assert.ok(!text.includes("Admin" + "123@"));
});

const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");

test("README có phần KPI2 với đủ bước chính", () => {
  assert.ok(readme.includes("KPI2-MARK:73"));
  for (const s of ["ADMIN_BOOTSTRAP_PASSWORD", "bootstrap-admin", "change-username", "admin-manage-user", "002_auth_plans.sql", "HUONG-DAN-KPI2", "Confirm email"]) {
    assert.ok(readme.includes(s), "README thiếu: " + s);
  }
});

test("README không lộ mật khẩu khởi tạo hay khóa dịch vụ", () => {
  assert.ok(!readme.includes("Admin" + "123@"));
  assert.ok(!/service_role/i.test(readme));
});

if (failed > 0) {
  console.log("FAIL: " + failed + " test lỗi");
  process.exit(1);
}
console.log("PASS");
