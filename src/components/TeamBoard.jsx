// YÊU CẦU (KPI): ma trận người theo tuần và biểu đồ cột KPI-MARK:65
import { weeklyMatrix } from '../lib/planning.js';
import { localDate } from '../lib/taskActions.js';

export default function TeamBoard({ members, tasks }) {
  const rows = weeklyMatrix(members, tasks, localDate());
  return (
    <section className="mt-6 overflow-x-auto">
      <h2 className="text-base font-semibold">{'Tiến độ theo tuần trong tháng'}</h2>
      <table className="mt-2 w-full border-collapse text-sm">
        <thead>
          <tr>
            {['Họ tên', 'Tuần 1', 'Tuần 2', 'Tuần 3', 'Tuần 4', 'Tuần 5', 'Hoàn thành'].map((h) => <th key={h} scope="col" className="border p-2">{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.member.id}>
              <td className="border p-2">{r.member.full_name}</td>
              {r.weeks.map((w, i) => <td key={i} className="border p-2 text-center">{w.planned ? `${w.done}/${w.planned}` : '-'}</td>)}
              <td className="border p-2">
                <div className="h-2 w-24 rounded bg-slate-200 dark:bg-slate-700" aria-hidden="true">
                  <div className="h-2 rounded bg-brand-700" style={{ width: `${Math.min(100, r.rate)}%` }} />
                </div>
                <span className="text-xs">{`${r.rate}%`}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
