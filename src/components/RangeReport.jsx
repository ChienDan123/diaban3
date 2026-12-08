// YÊU CẦU (KPI): bảng điểm quý, năm KPI-MARK:71
import { useEffect, useState } from 'react';
import { listTasks, listPeriodScores } from '../lib/data.js';
import { monthsOf, rangeScores } from '../lib/report.js';
import { fmt2 } from '../lib/scoring.js';

export default function RangeReport({ members, period, lateMode }) {
  const [kind, setKind] = useState('');
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    setRows(null);
    setError('');
    if (kind) {
      Promise.all(monthsOf(period, kind).map(async (month) => ({
        month,
        tasks: await listTasks({ periodMonth: month }),
        scores: await listPeriodScores(month)
      })))
        .then((data) => { if (alive) setRows(rangeScores(members, data, lateMode)); })
        .catch(() => { if (alive) setError('Không tải được dữ liệu.'); });
    }
    return () => { alive = false; };
  }, [kind, period, members, lateMode]);

  return (
    <section className="mt-6 text-sm">
      <label className="block">{'Tổng hợp theo kỳ (tính trên các tháng có việc)'}
        <select className="mt-1 min-h-touch w-full rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">{'Chưa chọn'}</option>
          <option value="quarter">{'Quý của tháng đang xem'}</option>
          <option value="year">{'Năm của tháng đang xem'}</option>
        </select>
      </label>
      {error ? <p role="alert">{error}</p> : null}
      {rows ? (
        <ul className="mt-2 space-y-1">
          {rows.length === 0 && <li>{'Chưa có dữ liệu.'}</li>}
          {rows.map((r) => (
            <li key={r.member.id} className="rounded-xl border border-slate-200 p-2 dark:border-slate-700">
              {`${r.member.full_name}: KPI ${fmt2(r.kpi)}; Tổng điểm ${fmt2(r.total)}; ${r.rating} (${r.months} tháng)`}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
