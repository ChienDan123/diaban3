(file mới, không có đoạn cũ)

THAY BẰNG:

```js
// YÊU CẦU (KPI2): kiểm tra logic kiểm tra hệ thống với client GIẢ (không gọi mạng). KPI2-MARK:43
import assert from "node:assert/strict";
import { runHealthCheck, summarize, exportText, sanitizeText } from "../src/lib/healthCheck.js";

const fake = {
  rpc: async () => ({ data: [{ name: "Bảng tasks tồn tại", ok: false, hint: "CREATE TABLE x" }], error: null }),
  functions: {
    invoke: async (fn) =>
      fn === "change-username"
        ? { data: null, error: { message: "x" } }
        : { data: { ok: true, site_url: "https://a.github.io/kpi/" }, error: null },
  },
  from: () => ({ select: () => ({ eq: () => ({ eq: async () => ({ count: 1, error: null }) }) }) }),
};
const env = { VITE_SUPABASE_URL: "https://abc.supabase.co", VITE_SUPABASE_ANON_KEY: "khoa-gia" };
const find = (items, s) => items.find((i) => i.name.includes(s));

const items = await runHealthCheck({
  supabase: fake, env, origin: "https://a.github.io/kpi/", fetchImpl: async () => ({ ok: true }),
});
assert.equal(find(items, "bootstrap-admin").ok, true);
assert.equal(find(items, "change-username").ok, false);
assert.match(find(items, "change-username").fix, /functions deploy change-username/);
assert.equal(find(items, "Bảng tasks").ok, false);
assert.equal(find(items, "đổi mật khẩu khởi tạo").ok, false);
assert.equal(find(items, "Site URL").ok, true);
assert.equal(summarize(items).pending, 3);
assert.equal(summarize(items).text, "Còn 3 mục cần làm");

const bad = await runHealthCheck({
  supabase: fake, env: {}, origin: "https://khac.example/",
  fetchImpl: () => { throw new Error("không được gọi khi thiếu biến"); },
});
assert.equal(bad[0].ok, false);
assert.equal(find(bad, "Kết nối").ok, false);
assert.equal(find(bad, "Site URL").ok, false);

const out = exportText(
  [{ name: "Mục A", ok: false, hint: "liên hệ nguoi@kpi.local token eyJhbGciOiJIUzI1.NiIsInR5cCI6IkpX.VCJ9abc", fix: "CREATE TABLE x" }],
  new Date("2026-03-02T08:00:00Z")
);
assert.ok(out.includes("✗ Mục A"));
assert.ok(!out.includes("@") && !out.includes("eyJ") && !out.includes("CREATE TABLE"));
assert.equal(sanitizeText("https://abc.supabase.co/x"), "[đã ẩn địa chỉ dự án]/x");

console.log("PASS (healthcheck)");
