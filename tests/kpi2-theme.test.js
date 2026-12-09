// YÊU CẦU (KPI2): kiểm tra token màu xanh lá và độ tương phản chữ/nền. KPI2-MARK:62
import assert from "node:assert/strict";
import fs from "node:fs";

const text = fs.readFileSync(new URL("../tailwind.config.js", import.meta.url), "utf8");
const get = (re) => {
  const m = re.exec(text);
  return m ? m[1].toUpperCase() : null;
};
// YÊU CẦU (KPI2): các mức 500/700/900/hover phải đọc trong khối brand, không lấy nhầm khối slate đứng trước. KPI2-MARK:62
const brandBlock = (/brand:\s*\{([^}]*)\}/.exec(text) || [])[1] || '';
const getB = (re) => {
  const m = re.exec(brandBlock);
  return m ? m[1].toUpperCase() : null;
};
const T = {
  ivory: get(/ivory:\s*'(#[0-9a-fA-F]{6})'/),
  ink: get(/ink:\s*'(#[0-9a-fA-F]{6})'/),
  line: get(/line:\s*'(#[0-9a-fA-F]{6})'/),
  night: get(/night:\s*'(#[0-9a-fA-F]{6})'/),
  gold: get(/gold:\s*'(#[0-9a-fA-F]{6})'/),
  danger: get(/danger:\s*'(#[0-9a-fA-F]{6})'/),
  soon: get(/soon:\s*'(#[0-9a-fA-F]{6})'/),
  b500: getB(/500:\s*'(#[0-9a-fA-F]{6})'/),
  b700: getB(/700:\s*'(#[0-9a-fA-F]{6})'/),
  b900: getB(/900:\s*'(#[0-9a-fA-F]{6})'/),
  hover: getB(/hover:\s*'(#[0-9a-fA-F]{6})'/),
};

function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const ratio = (a, b) => {
  const x = lum(a);
  const y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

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

test("token màu đúng bảng màu yêu cầu", () => {
  assert.equal(T.b500, "#16A34A");
  assert.equal(T.hover, "#15803D");
  assert.equal(T.ivory, "#F0FDF4");
  assert.equal(T.line, "#BBF7D0");
  assert.equal(T.ink, "#14532D");
  assert.equal(T.gold, "#F59E0B");
  assert.equal(T.danger, "#DC2626");
  assert.equal(T.soon, "#EAB308");
  assert.equal(T.night, "#052E16");
});

test("nút nền brand-700 với chữ trắng đạt tối thiểu 4.5:1", () => {
  assert.ok(ratio("#FFFFFF", T.b700) >= 4.5, String(ratio("#FFFFFF", T.b700)));
});

test("chữ chính trên nền và trên thẻ trắng đạt tối thiểu 7:1", () => {
  assert.ok(ratio(T.ink, T.ivory) >= 7);
  assert.ok(ratio(T.ink, "#FFFFFF") >= 7);
});

test("chữ sáng trên nền tối đạt tối thiểu 7:1; màu xanh chính trên nền tối đạt 4.5:1", () => {
  assert.ok(ratio(T.ivory, T.night) >= 7);
  assert.ok(ratio(T.b500, T.night) >= 4.5);
});

test("màu quá hạn trên nền trắng đạt tối thiểu 4.5:1", () => {
  assert.ok(ratio(T.danger, "#FFFFFF") >= 4.5);
});

test("cỡ chữ gốc 16px điện thoại và 17-18px từ 1024px", () => {
  assert.match(text, /html:\s*\{\s*fontSize:\s*'16px'\s*\}/);
  const m = /min-width:\s*1024px\)'\s*:\s*\{\s*html:\s*\{\s*fontSize:\s*'(\d+(?:\.\d+)?)px'/.exec(text);
  assert.ok(m, "thiếu khối cỡ chữ từ 1024px");
  const px = Number(m[1]);
  assert.ok(px >= 17 && px <= 18, "cỡ chữ " + px);
});

test("nút cao tối thiểu 44px vẫn còn token touch", () => {
  assert.match(text, /minHeight:\s*\{\s*touch:\s*'44px'\s*\}/);
});

if (failed > 0) {
  console.log("FAIL: " + failed + " test lỗi");
  process.exit(1);
}
console.log("PASS");
