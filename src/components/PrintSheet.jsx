// YÊU CẦU (KPI): bảng in A4 ngang đủ cột và khối tự đánh giá KPI-MARK:75
import { buildPrintRows } from '../lib/exporters.js';
import { taskPoints, fmt2, fmt4 } from '../lib/scoring.js';

export default function PrintSheet({ rows, period, lateMode }) {
  return (
    <div className="print-only text-xs">
      {rows.map((r) => {
        const sheet = buildPrintRows(r.tasks, { pointsOf: (t) => taskPoints(t, { lateMode }) });
        const c = r.computed;
        const total = ['', 'Tổng', '', '', '', sheet.totals.assigned, '', sheet.totals.quantity, '', '', sheet.totals.quality, '', '', sheet.totals.progress, ''];
        return (
          <section key={r.member.id} className="print-page">
            <h2 className="text-sm font-semibold">{`Bảng điểm hiệu quả kỳ ${period}: ${r.member.full_name}`}</h2>
            <table className="mt-2 w-full border-collapse">
              <thead>
                <tr>{sheet.columns.map((h) => <th key={h} className="border border-black p-1">{h}</th>)}</tr>
              </thead>
              <tbody>
                {[...sheet.rows, total].map((row, i) => (
                  <tr key={i}>{row.map((v, j) => <td key={j} className="border border-black p-1">{v}</td>)}</tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2">{`A = ${fmt4(c.a)}; B = ${fmt4(c.b)}; C = ${fmt4(c.c)}`}</p>
            <p>{`KPI: ${fmt2(c.kpi)}; Tổng điểm: ${fmt2(c.total)}; Xếp loại đề xuất: ${c.rating}`}</p>
            <div className="mt-3">
              <p className="font-semibold">{'Người thực hiện tự đánh giá'}</p>
              <div className="h-16 border border-black" />
              <p className="mt-2 text-right">{'Ký và ghi rõ họ tên'}</p>
            </div>
          </section>
        );
      })}
    </div>
  );
}
