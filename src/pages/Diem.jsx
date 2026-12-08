// YÊU CẦU (KPI): trang Điểm — bảng A/B/C/KPI/tổng, chọn kỳ, tính và in KPI-MARK:71
import { useEffect, useMemo, useState } from 'react';
import { Printer, Download } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { listProfiles, listTasks, listPeriodScores, upsertPeriodScore } from '../lib/data.js';
// YÊU CẦU (KPI): tính điểm cả nhóm KPI-MARK:74
import { computeTeam, fmt2, fmt4 } from '../lib/scoring.js';
import PrintSheet from '../components/PrintSheet.jsx';
import { isTeamMember } from '../lib/roles.js';
import RangeReport from '../components/RangeReport.jsx';
import { getLateMode, setLateMode } from '../lib/data.js';
import { localDate } from '../lib/taskActions.js';
import { buildPrintRows, buildScoreSummary, PRINT_COLUMNS } from '../lib/exporters.js';
import { taskPoints } from '../lib/scoring.js';

export default function Diem() {
  const { profile, isManager } = useAuth();
  const [period, setPeriod] = useState(localDate().slice(0, 7));
  // YÊU CẦU (KPI): quy ước việc chậm KPI-MARK:72
  const [lateMode, setLateModeState] = useState('reminder');
  useEffect(() => { getLateMode().then(setLateModeState).catch(() => {}); }, []);
  const changeLateMode = async (value) => {
    await setLateMode(value);
    setLateModeState(value);
  };
  const [members, setMembers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [scores, setScores] = useState([]);
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      setBusy(true);
      try {
        const p = await listProfiles();
        const t = await listTasks({ periodMonth: period, includeDeleted: false });
        const s = await listPeriodScores(period);
        if (!alive) return;
        // YÊU CẦU (KPI): quản trị viên thuần không được chấm điểm KPI-MARK:87
        setMembers(p.filter((x) => x.active !== false && isTeamMember(x)));
        setTasks(t);
        setScores(s);
      } finally { if (alive) setBusy(false); }
    })();
    return () => { alive = false; };
  }, [period]);

  // YÊU CẦU (KPI): người phụ trách có D KPI-MARK:74
  const rows = useMemo(
    () => computeTeam(members, tasks, { periodMonth: period, scores, lateMode }),
    [members, tasks, scores, period, lateMode]
  );

  const setCommon = async (memberId, value) => {
    const numeric = Math.max(0, Math.min(30, Number(value) || 0));
    // YÊU CẦU (KPI): lưu đúng D khi đổi điểm chung KPI-MARK:74
    const nextScores = [...scores.filter((s) => s.member_id !== memberId), { member_id: memberId, common_score: numeric }];
    const updated = computeTeam(members, tasks, { periodMonth: period, scores: nextScores, lateMode })
      .find((x) => x.member.id === memberId)?.computed;
    if (!updated) return;
    await upsertPeriodScore({
      member_id: memberId, period_month: period + '-01',
      a: updated.a, b: updated.b, c: updated.c, d: updated.d,
      kpi: updated.kpi, common_score: numeric, total: updated.total,
      group_no: updated.group_no, rating: updated.rating, locked: false
    });
    const fresh = await listPeriodScores(period);
    setScores(fresh);
  };

  const doPrint = () => { window.print(); };

  const doExcel = async () => {
    const XLSX = await import('xlsx');
    const sheets = rows.map((r) => ({
      member: r.member,
      tasks: r.tasks,
      computed: r.computed,
      pointsOf: (t) => taskPoints(t, { lateMode })
    }));
    const wb = XLSX.utils.book_new();
    for (const s of sheets) {
      const built = buildPrintRows(s.tasks, { pointsOf: s.pointsOf });
      const summary = buildScoreSummary(s.member, s.computed);
      const data = [PRINT_COLUMNS, ...built.rows,
        [], ['Tổng', '', '', '', '', built.totals.assigned, '', built.totals.quantity, '', '', built.totals.quality, '', '', built.totals.progress],
        [], ...summary, [], ['Người thực hiện tự đánh giá'], [''], [''], ['Ký và ghi rõ họ tên']];
      const ws = XLSX.utils.aoa_to_sheet(data);
      const name = String(s.member.full_name || 'Bang diem').replace(/[\\/?*[\]:]/g, ' ').slice(0, 31);
      XLSX.utils.book_append_sheet(wb, ws, name);
    }
    XLSX.writeFile(wb, `diem-${period}.xlsx`);
  };

  return (
    <main className="mx-auto w-full max-w-5xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Điểm hiệu quả</h1>
        <div className="flex gap-2">
          <input type="month" className="min-h-touch rounded-xl border border-slate-300 px-3 text-sm dark:border-slate-600 dark:bg-slate-900" value={period} onChange={(e) => setPeriod(e.target.value)} />
          <button type="button" onClick={doPrint} className="min-h-touch rounded-xl border border-slate-300 px-3 text-sm dark:border-slate-600"><Printer size={16} className="inline" aria-hidden="true" /> In</button>
          <button type="button" onClick={doExcel} className="min-h-touch rounded-xl bg-brand-700 px-3 text-sm text-white"><Download size={16} className="inline" aria-hidden="true" /> Excel</button>
        </div>
      </div>

      {isManager ? (
        <label className="mt-3 block text-sm">{'Quy ước việc chậm'}
          <select className="mt-1 min-h-touch w-full rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900" value={lateMode} onChange={(e) => changeLateMode(e.target.value)}>
            <option value="reminder">{'Tính theo hệ số nhắc nhở'}</option>
            <option value="zero">{'Việc chậm được 0 điểm'}</option>
          </select>
        </label>
      ) : null}

      {busy ? (
        <div className="mt-4 h-20 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-700" />
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-800">
                <th className="border p-2 text-left">Họ tên</th>
                <th className="border p-2">A</th>
                <th className="border p-2">B</th>
                <th className="border p-2">C</th>
                <th className="border p-2">KPI</th>
                <th className="border p-2">Điểm chung</th>
                <th className="border p-2">Tổng</th>
                <th className="border p-2">Nhóm</th>
                <th className="border p-2 text-left">Xếp loại</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.member.id}>
                  {/* YÊU CẦU (KPI): hiện cảnh báo KPI người phụ trách KPI-MARK:74 */}
                  <td className="border p-2">
                    {r.member.full_name}
                    {r.warning ? <p role="alert" className="text-xs text-amber-700 dark:text-amber-300">{r.warning}</p> : null}
                  </td>
                  <td className="border p-2 text-center">{fmt4(r.computed.a)}</td>
                  <td className="border p-2 text-center">{fmt4(r.computed.b)}</td>
                  <td className="border p-2 text-center">{fmt4(r.computed.c)}</td>
                  <td className="border p-2 text-center">{fmt2(r.computed.kpi)}</td>
                  <td className="border p-2 text-center">
                    {isManager ? (
                      <input type="number" min={0} max={30} step={0.5} defaultValue={r.computed.common_score}
                        onBlur={(e) => setCommon(r.member.id, e.target.value)}
                        className="w-16 rounded border border-slate-300 px-1 text-center dark:border-slate-600 dark:bg-slate-900" />
                    ) : fmt2(r.computed.common_score)}
                  </td>
                  <td className="border p-2 text-center">{fmt2(r.computed.total)}</td>
                  <td className="border p-2 text-center">{r.computed.group_no}</td>
                  <td className="border p-2">{r.computed.rating}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {/* YÊU CẦU (KPI): nội dung chỉ hiện khi in KPI-MARK:75 */}
      {!busy ? <RangeReport members={members} period={period} lateMode={lateMode} /> : null}
      {!busy ? <PrintSheet rows={rows} period={period} lateMode={lateMode} /> : null}
    </main>
  );
}
