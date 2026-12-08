// YÊU CẦU (KPI): danh sách theo tháng/tuần, tìm kiếm, bảng trên máy tính, thẻ trên điện thoại KPI-MARK:41
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
// YÊU CẦU (KPI): sửa việc, lọc tuần, Realtime KPI-MARK:69
import { listTasks, updateTask, softDeleteTask, restoreTask, subscribeTasks } from '../lib/data.js';
import EditTask from '../components/EditTask.jsx';
// YÊU CẦU (NC): hoàn thành ghi vào báo cáo tiến độ để số liệu thống nhất NC-MARK:54
import { addProgress, removeProgress } from '../lib/ncdata.js';
import { statusLabel, weekOfMonth, isLocked } from '../lib/taskView.js';
import { localDate } from '../lib/taskActions.js';
// YÊU CẦU (KPI): dùng chung cách tính tiến độ KPI-MARK:46
import { completePatch } from '../lib/taskActions.js';

export default function CongViec() {
  const { profile, isManager } = useAuth();
  const [week, setWeek] = useState('');
  const [editing, setEditing] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [periodMonth, setPeriodMonth] = useState(localDate().slice(0, 7));
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      if (!profile) return;
      setLoading(true);
      try {
        const t = await listTasks({ assigneeId: profile.id, periodMonth });
        setTasks(t);
      } finally {
        setLoading(false);
      }
    })();
  }, [profile?.id, periodMonth]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return tasks.filter((t) => {
      if (status && t.status !== status) return false;
      if (week && weekOfMonth(t.due_date) !== Number(week)) return false;
      if (!s) return true;
      return [t.title, t.product_label, t.note].some((v) => String(v || '').toLowerCase().includes(s));
    });
  }, [tasks, q, status, week]);

  useEffect(() => {
    if (!profile) return undefined;
    return subscribeTasks(() => listTasks({ assigneeId: profile.id, periodMonth }).then(setTasks).catch(() => {}));
  }, [profile?.id, periodMonth]);

  const saveEdit = async (patch) => {
    const { id } = editing;
    setEditing(null);
    await updateTask(id, patch);
    setTasks(await listTasks({ assigneeId: profile.id, periodMonth }));
  };

  // YÊU CẦU (KPI): hoàn tác trong 8 giây cho cả hoàn thành và xoá KPI-MARK:49
  const [undo, setUndo] = useState(null);
  useEffect(() => {
    if (!undo) return undefined;
    const timer = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(timer);
  }, [undo]);

  // YÊU CẦU (NC): hoàn thành = báo cáo phần còn lại, hoàn tác = bỏ báo cáo đó NC-MARK:54
  const markDone = async (t) => {
    const rest = Math.max(0, (Number(t.planned_qty) || 0) - (Number(t.done_qty) || 0));
    const log = rest > 0 ? await addProgress({ task: t, userId: profile.id, qty: rest, logDate: localDate() }) : null;
    setTasks(await listTasks({ assigneeId: profile.id, periodMonth }));
    setUndo({
      label: 'Đã hoàn thành. Hoàn tác',
      run: async () => {
        if (log) await removeProgress(log.id);
        setTasks(await listTasks({ assigneeId: profile.id, periodMonth }));
      }
    });
  };
  const remove = async (t) => {
    await softDeleteTask(t.id);
    setTasks((prev) => prev.filter((x) => x.id !== t.id));
    setUndo({
      label: 'Đã xoá. Hoàn tác',
      run: async () => {
        await restoreTask(t.id);
        setTasks((prev) => [...prev, t]);
      }
    });
  };
  const runUndo = async () => {
    const item = undo;
    setUndo(null);
    await item.run();
  };

  return (
    <main className="mx-auto w-full max-w-5xl p-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Công việc</h1>
        <Link to="/them" className="min-h-touch min-w-touch rounded-full bg-brand-700 px-3 text-white" aria-label="Thêm việc nhanh">
          <Plus size={20} aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-[160px_1fr_180px]">
        <label className="text-sm sm:col-span-3">
          {'Tuần trong tháng'}
          <select className="mt-1 min-h-touch w-full rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900" value={week} onChange={(e) => setWeek(e.target.value)}>
            <option value="">{'Cả tháng'}</option>
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{`Tuần ${n}`}</option>)}
          </select>
        </label>
        <label className="text-sm">
          Tháng
          <input type="month" className="mt-1 min-h-touch w-full rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900" value={periodMonth} onChange={(e) => setPeriodMonth(e.target.value)} />
        </label>
        <label className="text-sm">
          Tìm kiếm
          <span className="relative mt-1 block">
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            {/* YÊU CẦU (KPI): đích của phím / KPI-MARK:46 */}
                        <input data-search-input className="min-h-touch w-full rounded-xl border border-slate-300 pl-9 pr-3 dark:border-slate-600 dark:bg-slate-900" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tiêu đề, sản phẩm, ghi chú" />
          </span>
        </label>
        <label className="text-sm">
          Trạng thái
          <select className="mt-1 min-h-touch w-full rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Tất cả</option>
            <option value="planned">Chưa bắt đầu</option>
            <option value="in_progress">Đang làm</option>
            <option value="done">Hoàn thành</option>
            <option value="cancelled">Đã hủy</option>
          </select>
        </label>
      </div>

      {loading ? (
        <div className="mt-4 space-y-2" aria-busy="true">
          {[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-700" />)}
        </div>
      ) : (
        <>
          <table className="mt-4 hidden w-full border-collapse text-sm sm:table">
            <caption className="sr-only">Danh sách đầu việc trong tháng</caption>
            <thead>
              <tr>
                {['Nội dung', 'Sản phẩm', 'Điểm', 'Số lượng', 'Hạn', 'Trạng thái', ''].map((h) => (
                  <th key={h} scope="col" className="border-b p-2 text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => (
                <tr key={t.id}>
                  <td className="border-b p-2">{t.title}</td>
                  <td className="border-b p-2">{t.product_label || '—'}</td>
                  <td className="border-b p-2 text-right">{t.base_points}</td>
                  <td className="border-b p-2 text-right">{t.done_qty}/{t.planned_qty}</td>
                  <td className="border-b p-2">{String(t.due_date || '').slice(0, 10)}</td>
                  <td className="border-b p-2">{statusLabel(t.status)}</td>
                  <td className="border-b p-2">
                    {t.status !== 'done' && (
                      <button type="button" className="min-h-touch rounded-xl bg-emerald-600 px-3 text-xs text-white" onClick={() => markDone(t)}>{'Hoàn thành'}</button>
                    )}
                    <button type="button" className="ml-2 min-h-touch rounded-xl border border-slate-300 px-3 text-xs" onClick={() => setEditing(t)}>{'Sửa'}</button>
                    {!isLocked(t, isManager) && (
                      <button type="button" className="ml-2 min-h-touch rounded-xl border border-rose-400 px-3 text-xs" onClick={() => remove(t)}>{'Xoá'}</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="mt-4 space-y-2 sm:hidden">
            {filtered.map((t) => (
              <li key={t.id} className="rounded-2xl bg-white p-3 shadow-sm dark:bg-slate-800">
                <p className="font-medium">{t.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t.product_label || '—'} · Hạn {String(t.due_date || '').slice(0, 10)} · {t.done_qty}/{t.planned_qty}</p>
                {t.status !== 'done' && (
                  <button type="button" className="mt-2 min-h-touch rounded-xl bg-emerald-600 px-3 text-sm text-white" onClick={() => markDone(t)}>{'Hoàn thành'}</button>
                )}
                <button type="button" className="ml-2 mt-2 min-h-touch rounded-xl border border-slate-300 px-3 text-sm" onClick={() => setEditing(t)}>{'Sửa'}</button>
                {!isLocked(t, isManager) && (
                  <button type="button" className="ml-2 mt-2 min-h-touch rounded-xl border border-rose-400 px-3 text-sm" onClick={() => remove(t)}>{'Xoá'}</button>
                )}
              </li>
            ))}
          </ul>

          {!filtered.length && <p className="mt-4 rounded-2xl bg-white p-6 text-sm text-slate-600 shadow-sm dark:bg-slate-800 dark:text-slate-300">Không có đầu việc khớp điều kiện.</p>}
        </>
      )}
      {editing ? <EditTask key={editing.id} task={editing} isManager={isManager} onClose={() => setEditing(null)} onSave={saveEdit} /> : null}
      {undo ? (
        <div role="status" className="fixed bottom-24 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-900 px-4 text-xs text-white">
          <button type="button" onClick={runUndo} className="min-h-touch font-semibold underline">{undo.label}</button>
        </div>
      ) : null}
    </main>
  );
}
