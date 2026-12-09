// YÊU CẦU (NC): thống kê báo cáo tiến độ, lọc, tìm trong ghi chú, xuất Excel, cảnh báo NC-MARK:51
import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { listProfiles, listTasks } from '../lib/data.js';
import { listProgress, getScheduleSettings, updateProgress, removeProgress } from '../lib/ncdata.js';
import {
  filterLogs, aggregate, exportRows, buildAlerts, canEditLog, isOpenTask, taskStart, periodRange
} from '../lib/progress.js';
import { validateFields } from '../lib/sensitive.js';
// YÊU CẦU (KPI2): thống kê theo người và theo nhãn KPI2-MARK:58
import { summarizeBy } from '../lib/statsBy.js';
import { localDate } from '../lib/taskActions.js';

// YÊU CẦU (KPI2): ô nhập dùng token màu chủ đề. KPI2-MARK:62
const FIELD = 'mt-1 min-h-touch w-full rounded-xl border border-kpi-border bg-kpi-card px-3 text-kpi-text';
const UNITS = [['day', 'Theo ngày'], ['week', 'Theo tuần'], ['month', 'Theo tháng']];

export default function ThongKe() {
  const { profile, isManager } = useAuth();
  const today = localDate();
  const [from, setFrom] = useState(periodRange('month', today).start);
  const [to, setTo] = useState(today);
  const [userId, setUserId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [tag, setTag] = useState('');
  const [q, setQ] = useState('');
  const [unit, setUnit] = useState('day');
  const [logs, setLogs] = useState([]);
  const [allLogs, setAllLogs] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [people, setPeople] = useState([]);
  const [cfg, setCfg] = useState({});
  const [message, setMessage] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [l, t, c, p] = await Promise.all([
          listProgress({ from, to }), listTasks(), getScheduleSettings(), isManager ? listProfiles() : Promise.resolve([])
        ]);
        const start = t.filter(isOpenTask).map(taskStart).sort()[0];
        const a = start ? await listProgress({ from: start }) : [];
        if (alive) {
          setLogs(l);
          setTasks(t);
          setCfg(c);
          setPeople(p);
          setAllLogs(a);
        }
      } catch (e) {
        if (alive) setMessage(e.message || 'Không tải được dữ liệu.');
      }
    })();
    return () => { alive = false; };
  }, [from, to, isManager, tick]);

  const nameOf = (id) => (id === profile.id ? profile.full_name || 'Tôi' : (people.find((p) => p.id === id) || {}).full_name || 'Thành viên');
  const titleOf = (id) => (tasks.find((t) => t.id === id) || {}).title || '—';
  const shown = filterLogs(logs, { userId, taskId, tag, text: q });
  const totals = aggregate(shown, unit);
  // YÊU CẦU (KPI2): gom theo người và theo nhãn từ cùng bộ lọc KPI2-MARK:58
  const byUser = summarizeBy(shown, 'user', { nameOf });
  const byTag = summarizeBy(shown, 'tag');
  const sum = shown.reduce((s, l) => s + (Number(l.qty) || 0), 0);
  const alerts = buildAlerts({ tasks: userId ? tasks.filter((t) => t.assignee_id === userId) : tasks, logs: allLogs, today, cfg });

  const edit = async (l) => {
    const qtyText = window.prompt('Số lượng mới', String(l.qty));
    if (qtyText === null) return;
    const noteText = window.prompt('Ghi chú', l.note || '');
    if (noteText === null) return;
    const check = validateFields([{ field: 'note', label: 'Ghi chú', value: noteText }]);
    if (!check.ok) return setMessage(check.errors[0].message);
    try {
      await updateProgress(l.id, { qty: qtyText, note: noteText });
      setMessage('Đã sửa báo cáo.');
      setTick((n) => n + 1);
    } catch (e) {
      setMessage(e.message || 'Không sửa được.');
    }
  };

  const remove = async (l) => {
    if (!window.confirm('Xóa báo cáo này?')) return;
    try {
      await removeProgress(l.id);
      setMessage('Đã xóa báo cáo.');
      setTick((n) => n + 1);
    } catch (e) {
      setMessage(e.message || 'Không xóa được.');
    }
  };

  const exportExcel = async () => {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(exportRows(shown, { taskTitle: titleOf, userName: nameOf })), 'Bao cao');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Kỳ', 'Số lượng'], ...totals.map((t) => [t.key, t.qty])]), 'Tong hop');
    // YÊU CẦU (KPI2): thêm hai trang tính theo người và theo nhãn KPI2-MARK:58
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Người', 'Số lượng', 'Số báo cáo'], ...byUser.map((r) => [r.label, r.qty, r.count])]), 'Theo nguoi');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Nhãn', 'Số lượng', 'Số báo cáo'], ...byTag.map((r) => [r.label, r.qty, r.count])]), 'Theo nhan');
    XLSX.writeFile(wb, `bao-cao-${from}-${to}.xlsx`);
  };

  return (
    <main className="mx-auto w-full max-w-5xl p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">{'Thống kê'}</h1>
        <button type="button" onClick={exportExcel} className="min-h-touch rounded-xl bg-brand-700 px-3 text-white">
          <Download size={16} className="inline" aria-hidden="true" /> {'Excel'}
        </button>
      </div>

      {alerts.length ? (
        <ul className="mt-3 rounded-xl bg-amber-50 p-3 text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">
          {alerts.map((a, i) => <li key={`${a.taskId}-${a.type}-${i}`}>{`${isManager ? `${nameOf(a.userId)} · ` : ''}${a.title}: ${a.text}`}</li>)}
        </ul>
      ) : null}

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <label>{'Từ ngày'}<input type="date" className={FIELD} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>{'Đến ngày'}<input type="date" className={FIELD} value={to} onChange={(e) => setTo(e.target.value)} /></label>
        {isManager ? (
          <label>{'Người'}
            <select className={FIELD} value={userId} onChange={(e) => setUserId(e.target.value)}>
              <option value="">{'Tất cả'}</option>
              {people.map((p) => <option key={p.id} value={p.id}>{p.full_name || p.username}</option>)}
            </select>
          </label>
        ) : null}
        <label>{'Đầu việc'}
          <select className={FIELD} value={taskId} onChange={(e) => setTaskId(e.target.value)}>
            <option value="">{'Tất cả'}</option>
            {tasks.filter((t) => !userId || t.assignee_id === userId).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
          </select>
        </label>
        <label>{'Thẻ'}<input className={FIELD} placeholder="#từ-khóa" value={tag} onChange={(e) => setTag(e.target.value)} /></label>
        <label>{'Tìm trong ghi chú'}<input className={FIELD} value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {UNITS.map(([k, label]) => (
          <button key={k} type="button" onClick={() => setUnit(k)} className={`min-h-touch rounded-xl border px-3 ${unit === k ? 'border-brand-700 bg-brand-50 dark:bg-kpi-bg' : 'border-kpi-border'}`}>{label}</button>
        ))}
        <span>{`Tổng số lượng: ${sum}`}</span>
      </div>
      <ul className="mt-2 flex flex-wrap gap-2">
        {totals.map((t) => <li key={t.key} className="rounded-xl border border-kpi-border px-2 py-1">{`${t.key}: ${t.qty}`}</li>)}
        {totals.length === 0 && <li>{'Không có báo cáo trong kỳ đã chọn.'}</li>}
      </ul>

      {/* YÊU CẦU (KPI2): thống kê theo người (chỉ người quản lý) và theo nhãn KPI2-MARK:58 */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {isManager ? (
          <section aria-label="Thống kê theo người">
            <h2 className="font-semibold">{'Theo người'}</h2>
            <ul className="mt-1 space-y-1">
              {byUser.map((r) => <li key={r.key}>{`${r.label}: ${r.qty} (${r.count} báo cáo)`}</li>)}
              {byUser.length === 0 && <li>{'Chưa có số liệu.'}</li>}
            </ul>
          </section>
        ) : null}
        <section aria-label="Thống kê theo nhãn">
          <h2 className="font-semibold">{'Theo nhãn'}</h2>
          <ul className="mt-1 space-y-1">
            {byTag.map((r) => <li key={r.key}>{`${r.label}: ${r.qty} (${r.count} báo cáo)`}</li>)}
            {byTag.length === 0 && <li>{'Chưa có số liệu.'}</li>}
          </ul>
        </section>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>{['Ngày', 'Người', 'Đầu việc', 'Số lượng', 'Ghi chú', ''].map((h) => <th key={h} scope="col" className="border-b p-2 text-left">{h}</th>)}</tr>
          </thead>
          <tbody>
            {shown.map((l) => (
              <tr key={l.id}>
                <td className="border-b p-2">{String(l.log_date).slice(0, 10)}</td>
                <td className="border-b p-2">{nameOf(l.user_id)}</td>
                <td className="border-b p-2">{titleOf(l.task_id)}</td>
                <td className="border-b p-2 text-right">{l.qty}</td>
                <td className="border-b p-2">{l.note || ''}</td>
                <td className="border-b p-2">
                  {canEditLog(l, profile.id) ? (
                    <>
                      <button type="button" onClick={() => edit(l)} className="min-h-touch rounded-xl border border-kpi-border px-3">{'Sửa'}</button>
                      <button type="button" onClick={() => remove(l)} className="ml-2 min-h-touch rounded-xl border border-kpi-danger px-3">{'Xóa'}</button>
                    </>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {message ? <p role="status" className="mt-3">{message}</p> : null}
    </main>
  );
}
