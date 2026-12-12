// YÊU CẦU (KPI2): khẳng định file nhánh B, C, H sạch đầu và cuối, mã neo hướng dẫn khớp healthCheck.js, README có phần KPI2; dữ liệu GIẢ, không đọc dữ liệu thật. KPI2-MARK:13
(async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const assert = (await import('node:assert')).default;

  const read = (rel) => fs.readFileSync(path.resolve(...rel.split('/')), 'utf8');
  const FENCE = String.fromCharCode(96).repeat(3);
  const MARK = /^(\/\/|<!--) YÊU CẦU \(KPI2\):.*KPI2-MARK:\d+/;
  const FILES = [
    'src/lib/planner.js',
    'tests/planner.test.js',
    'supabase/functions/_shared/common.ts',
    'supabase/functions/bootstrap-admin/index.ts',
    'supabase/functions/change-username/index.ts',
    'supabase/functions/admin-manage-user/index.ts',
    'docs/HUONG-DAN-KPI2.md',
  ];

  const tests = [];
  const test = (name, fn) => tests.push([name, fn]);

  test('dòng đầu của mỗi file là chú thích YÊU CẦU (KPI2), không có câu giải thích lọt vào', () => {
    for (const rel of FILES) {
      const first = read(rel).replace(/^\uFEFF/, '').split(/\r?\n/)[0];
      assert.match(first, MARK, rel + ' dòng 1: ' + first);
    }
  });

  test('không còn dòng rào ba dấu huyền ở đầu hay cuối file', () => {
    for (const rel of FILES) {
      const bad = read(rel).split(/\r?\n/).findIndex((l) => l.trim().startsWith(FENCE));
      assert.strictEqual(bad, -1, rel + ' còn dòng rào ở dòng ' + (bad + 1));
    }
  });

  // YÊU CẦU (KPI2): mã neo thật của healthCheck.js có dạng doc: '#buoc-N'; hướng dẫn phải có đúng thẻ id tương ứng. KPI2-MARK:72
  test('mã neo trong hướng dẫn khớp mã bước của healthCheck.js', () => {
    const hc = read('src/lib/healthCheck.js');
    const anchors = [...new Set([...hc.matchAll(/doc: '#(buoc-\d+)'/g)].map((m) => m[1]))];
    assert.ok(anchors.length >= 4, 'không đọc được mã neo từ healthCheck.js');
    const doc = read('docs/HUONG-DAN-KPI2.md');
    for (const id of anchors) assert.ok(doc.includes('id="' + id + '"'), 'hướng dẫn thiếu mã neo ' + id);
  });

  test('số bước trong hướng dẫn khớp lời nhắc của syscheck.js (Bước 2, 6, 8)', () => {
    const doc = read('docs/HUONG-DAN-KPI2.md');
    assert.match(doc, /^## Bước 2\..*migration/im);
    assert.match(doc, /^## Bước 6\..*Edge Function/im);
    assert.match(doc, /^## Bước 8\..*Site URL/im);
    assert.ok(doc.includes('KPI2-MARK:71'));
  });

  test('bootstrap-admin có chế độ ping và mã already_bootstrapped', () => {
    const src = read('supabase/functions/bootstrap-admin/index.ts');
    assert.ok(src.includes('ping'));
    assert.ok(src.includes('already_bootstrapped'));
    assert.ok(src.includes('ADMIN_BOOTSTRAP_PASSWORD'));
  });

  test('không lộ mật khẩu khởi tạo trong file nhánh B, C, H và README', () => {
    for (const rel of [...FILES, 'README.md']) assert.ok(!/Admin123/i.test(read(rel)), rel + ' chứa mật khẩu khởi tạo');
  });

  test('README có phần KPI2 và trỏ tới hướng dẫn', () => {
    const rd = read('README.md');
    assert.ok(rd.includes('KPI2-MARK:74'));
    assert.ok(rd.includes('docs/HUONG-DAN-KPI2.md'));
    assert.ok(rd.includes('bootstrap-admin'));
    assert.ok(rd.includes('ADMIN_BOOTSTRAP_PASSWORD'));
  });

  let failed = 0;
  for (const [name, fn] of tests) {
    try {
      fn();
      console.log('  ok   ' + name);
    } catch (e) {
      failed += 1;
      console.log('  LỖI  ' + name + ' -> ' + e.message);
    }
  }
  if (failed) {
    console.log('FAIL (' + failed + '/' + tests.length + ')');
    process.exitCode = 1;
  } else {
    console.log('PASS (' + tests.length + ' ca)');
  }
})();
