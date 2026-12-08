// YÊU CẦU (KPI): kiểm dựng bảng in và tóm tắt KPI-MARK:16
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPrintRows, buildScoreSummary, PRINT_COLUMNS } from '../src/lib/exporters.js';

test('buildPrintRows dựng đúng cột và tổng', () => {
  const t = {
    base_points: 50, planned_qty: 2, done_qty: 2, on_time_qty: 2, late_qty: 0,
    rework_count: 0, reminder_count: 0, quality_level: 'ok', status: 'done',
    deleted_at: null, title: 'Báo cáo', product_label: 'Báo cáo', note: '',
    due_date: '2026-12-15', completed_at: '2026-12-15'
  };
  const pts = () => ({ assigned: 100, quantity: 100, quality: 100, progress: 100 });
  const r = buildPrintRows([t], { pointsOf: pts });
  assert.equal(r.columns.length, PRINT_COLUMNS.length);
  assert.equal(r.rows.length, 1);
  assert.equal(r.totals.assigned, 100);
  assert.equal(r.totals.quantity, 100);
  assert.equal(r.totals.quality, 100);
  assert.equal(r.totals.progress, 100);
});

test('buildPrintRows bỏ việc đã hủy và đã xoá', () => {
  const base = { base_points: 10, planned_qty: 1, done_qty: 0, on_time_qty: 0, late_qty: 0, rework_count: 0, reminder_count: 0, quality_level: 'ok', deleted_at: null, title: '', product_label: '', note: '', due_date: '2026-12-15', completed_at: null };
  const pts = () => ({ assigned: 0, quantity: 0, quality: 0, progress: 0 });
  const r = buildPrintRows(
    [{ ...base, status: 'cancelled' }, { ...base, status: 'done', deleted_at: '2026-12-01' }, { ...base, status: 'planned' }],
    { pointsOf: pts }
  );
  assert.equal(r.rows.length, 1);
});

test('buildScoreSummary trả đủ dòng', () => {
  const s = buildScoreSummary(
    { full_name: 'Trần Thị Bình' },
    { a: 1, b: 0.9, c: 1, d: 0, kpi: 96.67, common_score: 30, total: 97.67, group_no: 1, rating: 'Hoàn thành xuất sắc' }
  );
  assert.ok(s.some(([k]) => k === 'KPI'));
  assert.ok(s.some(([k]) => k === 'Tổng điểm'));
});
