// YÊU CẦU (KPI): Hôm nay — việc đến hạn, quá hạn, sắp đến hạn; nút thao tác một chạm KPI-MARK:40
import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, RefreshCcw, Bell, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { listTasks, updateTask, listCatalog, generateRecurring, subscribeTasks } from '../lib/data.js';
import DailyBrief from '../components/DailyBrief.jsx';
// YÊU CẦU (KPI2): lời chào theo giờ kèm số việc hôm nay KPI2-MARK:69
import { getGreeting } from '../lib/greeting.js';
// YÊU CẦU (NC): kế hoạch hôm nay và báo cáo qua progress_logs NC-MARK:53
import TodayPlan from '../components/TodayPlan.jsx';
import { addProgress, removeProgress } from '../lib/ncdata.js';
import { needsAck } from '../lib/taskView.js';
// YÊU CẦU (KPI2): lời chào theo giờ KPI2-MARK:64
import { ensureRecurring } from '../lib/planning.js';
// YÊU CẦU (KPI): dùng chung cách tính tiến độ KPI-MARK:45
import { localDate, progressPatch, completePatch } from '../lib/taskActions.js';

const isoDate = (d) => localDate(d);
const addDays = (date, n) => { const d = new Date(date); d.setDate(d.getDate() + n); return d; };

export default function HomNay() {
  const { profile } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  // YÊU CẦU (KPI): hoàn tác trong 8 giây KPI-MARK:45
  const [undo, setUndo] = useState(null);

  useEffect(() => {
    if (!undo) return undefined;
    const timer = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(timer);
  }, [undo]);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!profile) return;
      setLoading(true);
      try {
        // YÊU CẦU (KPI): tự sinh việc lặp của tháng, lỗi không chặn màn hình KPI-MARK:57
        await ensureRecurring({ listCatalog, generateRecurring }, profile.id, localDate().slice(0, 7)).catch(() => {});
        const t = await listTasks({ assigneeId: profile.id });
        if (alive) setTasks(t);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [profile?.id]);

  // YÊU CẦU (KPI): việc mới hiện ngay KPI-MARK:78
  useEffect(() => {
    if (!profile) return undefined;
    return subscribeTasks(() => listTasks({ assigneeId: profile.id }).then(setTasks).catch(() => {}));
  }, [profile?.id]);

  const today = isoDate(new Date());
  const soon = isoDate(addDays(new Date(), 2));

  const buckets = useMemo(() => {
    const out = { overdue: [], dueToday: [], soonList: [] };
    for (const t of tasks) {
      if (t.status === 'done' || t.status === 'cancelled' || t.deleted_at) continue;
      const d = String(t.due_date || '').slice(0, 10);
      if (!d) continue;
      if (d < today) out.overdue.push(t);
      else if (d === today) out.dueToday.push(t);
      else if (d <= soon) out.soonList.push(t);
    }
    return out;
  }, [tasks, today, soon]);

  // YÊU CẦU (KPI): lưu giá trị cũ để hoàn tác KPI-MARK:45
  const act = async (t, patch, msg) => {
    const prev = Object.fromEntries(Object.keys(patch).map((k) => [k, t[k] ?? null]));
    await updateTask(t.id, patch);
    setTasks((list) => list.map((x) => (x.id === t.id ? { ...x, ...patch } : x)));
    setUndo({ id: t.id, prev, msg });
  };
  // YÊU CẦU (NC): +1 và Hoàn thành ghi vào báo cáo tiến độ, hoàn tác bằng cách bỏ báo cáo NC-MARK:53
  const reloadTasks = async () => setTasks(await listTasks({ assigneeId: profile.id }));
  const handleUndo = async () => {
    if (!undo) return;
    const { id, prev, logId } = undo;
    setUndo(null);
    if (logId) {
      await removeProgress(logId);
      await reloadTasks();
      return;
    }
    await updateTask(id, prev);
    setTasks((list) => list.map((x) => (x.id === id ? { ...x, ...prev } : x)));
  };
  const ack = (t) => act(t, { acknowledged_at: new Date().toISOString() }, 'Đã xác nhận nhận việc');
  const report = async (t, qty, msg) => {
    if (qty < 1) return;
    const log = await addProgress({ task: t, userId: profile.id, qty, logDate: localDate() });
    await reloadTasks();
    setUndo({ id: t.id, prev: null, logId: log.id, msg });
  };
  const inc = (t) => report(t, 1, 'Đã tăng số lượng');
  const complete = (t) => report(t, Math.max(0, (Number(t.planned_qty) || 0) - (Number(t.done_qty) || 0)), 'Đã hoàn thành');
  const rework = (t) => act(t, { rework_count: (t.rework_count || 0) + 1, status: 'in_progress' }, 'Đã ghi nhận cần sửa');
  const remind = (t) => act(t, { reminder_count: (t.reminder_count || 0) + 1 }, 'Đã ghi nhận bị nhắc');

  const Card = ({ t, tone }) => (
    <article className={`rounded-2xl border p-3 ${tone}`}>
      <p className="truncate font-medium">{t.title}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Hạn: {String(t.due_date || '').slice(0, 10)} · {t.done_qty}/{t.planned_qty}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={() => inc(t)} className="min-h-touch rounded-xl border border-slate-300 px-3 text-xs dark:border-slate-600" aria-label="Tăng một">
          <Plus size={14} aria-hidden="true" className="inline" /> 1
        </button>
        <button type="button" onClick={() => complete(t)} className="min-h-touch rounded-xl bg-emerald-600 px-3 text-xs text-white">
          <CheckCircle2 size={14} aria-hidden="true" className="inline" /> Hoàn thành
        </button>
        <button type="button" onClick={() => rework(t)} className="min-h-touch rounded-xl bg-amber-500 px-3 text-xs text-white">
          <RefreshCcw size={14} aria-hidden="true" className="inline" /> Cần sửa
        </button>
        <button type="button" onClick={() => remind(t)} className="min-h-touch rounded-xl bg-rose-600 px-3 text-xs text-white">
          <Bell size={14} aria-hidden="true" className="inline" /> Bị nhắc
        </button>
      </div>
    </article>
  );

  return (
    <main className="mx-auto w-full max-w-3xl p-4">
      <h1 className="text-xl font-semibold">Hôm nay</h1>
      {/* YÊU CẦU (KPI2): dải chào chuyển sắc KPI2-MARK:64 */}
      <p className="kpi-header-gradient mt-2 rounded-2xl p-4 font-medium">
        {loading ? 'Xin chào!' : getGreeting(new Date(), profile?.full_name, buckets.overdue.length + buckets.dueToday.length)}
      </p>

      {!loading ? (
        <DailyBrief overdue={buckets.overdue.length} dueToday={buckets.dueToday.length} soon={buckets.soonList.length} newTasks={tasks.filter(needsAck)} onAck={ack} />
      ) : null}
      {!loading ? <TodayPlan tasks={tasks} userId={profile.id} onChanged={reloadTasks} /> : null}

      {loading ? (
        <div className="mt-4 space-y-2" aria-busy="true">
          {[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-700" />)}
        </div>
      ) : (
        <>
          <section className="mt-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-rose-700 dark:text-rose-300">
              <AlertCircle size={16} aria-hidden="true" /> Quá hạn ({buckets.overdue.length})
            </h2>
            <div className="mt-2 space-y-2">
              {buckets.overdue.length === 0 && <p className="text-sm text-slate-500">Không có việc quá hạn.</p>}
              {buckets.overdue.map((t) => <Card key={t.id} t={t} tone="border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/30" />)}
            </div>
          </section>
          <section className="mt-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-amber-700 dark:text-amber-300">
              <Clock size={16} aria-hidden="true" /> Đến hạn hôm nay ({buckets.dueToday.length})
            </h2>
            <div className="mt-2 space-y-2">
              {buckets.dueToday.length === 0 && <p className="text-sm text-slate-500">Không có việc đến hạn hôm nay.</p>}
              {buckets.dueToday.map((t) => <Card key={t.id} t={t} tone="border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30" />)}
            </div>
          </section>
          <section className="mt-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
              <Clock size={16} aria-hidden="true" /> Sắp đến hạn (2 ngày tới) ({buckets.soonList.length})
            </h2>
            <div className="mt-2 space-y-2">
              {buckets.soonList.length === 0 && <p className="text-sm text-slate-500">Chưa có việc sắp đến hạn.</p>}
              {buckets.soonList.map((t) => <Card key={t.id} t={t} tone="border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30" />)}
            </div>
          </section>
        </>
      )}

      {/* YÊU CẦU (KPI): nút hoàn tác KPI-MARK:45 */}
      {undo ? (
        <div role="status" className="fixed bottom-24 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 whitespace-nowrap rounded-full bg-slate-900 px-4 text-xs text-white shadow-lg dark:bg-slate-100 dark:text-slate-900">
          <span>{undo.msg}</span>
          <button type="button" onClick={handleUndo} className="min-h-touch font-semibold underline">{'Hoàn tác'}</button>
        </div>
      ) : null}
    </main>
  );
}
