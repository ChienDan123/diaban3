// YÊU CẦU (KPI): kiểm chặn nội dung định danh KPI-MARK:13
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkSensitive, validateFields } from '../src/lib/sensitive.js';

test('Chặn chuỗi 12 chữ số liên tiếp', () => {
  assert.equal(checkSensitive('Mã 123456789012 không hợp lệ').ok, false);
});

test('Chặn số điện thoại 10 số đầu 03/05/07/08/09', () => {
  for (const s of ['0912345678', '0398765432', '0587654321', '0786543210', '0898765432']) {
    assert.equal(checkSensitive('Liên hệ ' + s).ok, false, s);
  }
});

test('Chặn số điện thoại có ngăn cách', () => {
  assert.equal(checkSensitive('Gọi 091 234 5678').ok, false);
  assert.equal(checkSensitive('Gọi 0912.345.678').ok, false);
  assert.equal(checkSensitive('Gọi +84 912 345 678').ok, false);
});

test('Chặn địa chỉ email', () => {
  assert.equal(checkSensitive('Gửi tới abc@example.com').ok, false);
});

test('Chặn biển số xe', () => {
  assert.equal(checkSensitive('Xe 29A-123.45 đỗ ở đây').ok, false);
  assert.equal(checkSensitive('Xe 30F-12345 đỗ ở đây').ok, false);
});

test('Cho qua câu bình thường', () => {
  assert.equal(checkSensitive('Báo cáo tuần số 3').ok, true);
  assert.equal(checkSensitive('Kế hoạch tháng 12').ok, true);
  assert.equal(checkSensitive('Hồ sơ đề xuất ngày 15').ok, true);
  assert.equal(checkSensitive('').ok, true);
});

test('validateFields liệt kê lỗi theo trường', () => {
  const r = validateFields([
    { field: 'title', label: 'Tiêu đề', value: 'Liên hệ 0912345678' },
    { field: 'note', label: 'Ghi chú', value: 'Bình thường' }
  ]);
  assert.equal(r.ok, false);
  assert.equal(r.errors.length, 1);
  assert.equal(r.errors[0].field, 'title');
});
