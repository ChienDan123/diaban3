// YÊU CẦU (NC): màn hình Hôm nay: chỉ tiêu hôm nay, đã làm, còn cả kỳ, thanh tiến độ, báo cáo số lượng và ghi chú NC-MARK:40
import { useEffect, useMemo, useState } from 'react';
import ConfirmNotice, { noticeHiddenThisSession } from './ConfirmNotice.jsx';
import { listProgress, getScheduleSettings, addProgress } from '../lib/ncdata.js';
// YÊU CẦU (KPI2): nhãn nhanh KPI2-MARK:56
import { scheduleForTask, buildAlerts, isOpenTask, taskStart, STATUS_LABEL, quickTags, addTag } from '../lib/progress.js';
import { validateFields } from '../lib/sensitive.js';
import { localDate } from '../lib/taskActions.js';
// YÊU CẦU (KPI2): câu động viên và huy hiệu KPI2-MARK:69
import { getEncouragement, getBadges, scheduleToInfo } from '../lib/greeting.js';
// YÊU CẦU (KPI2): chữ "Hôm nay cần X · Đã làm Y · Còn lại Z" và thông báo vượt chỉ tiêu KPI2-MARK:50
import { todayLine } from '../lib/todayCard.js';
// YÊU CẦU (KPI2): câu động viên và huy hiệu KPI2-MARK:50

// YÊU CẦU (KPI2): viền ô nhập đủ rõ (3:1) và nền tối xanh lá KPI2-MARK:69
const FIELD = 'min-h-touch rounded-xl border border-brand-500 px-3 dark:bg-night';

// YÊU CẦU (KPI2): nhận danh sách nhãn nhanh KPI2-MARK:56
function PlanCard({ task, s, userId, onChanged, tags = [] }) {
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [waiting, setWaiting] = useState(null);
  const [busy, setBusy] = useState(false);
  const planned = Number(task.planned_qty) || 0;
  const pct = planned ? Math.min(100, Math.round((s.doneTotal / planned) * 100)) : 0;
  // YÊU CẦU (KPI2): câu động viên và huy hiệu theo kết quả hôm nay KPI2-MARK:69
  const info = scheduleToInfo(s);
  const badges = getBadges(info);
  // YÊU CẦU (KPI2): chỉ một nguồn dữ liệu cho câu động viên KPI2-MARK:50
  const cheer = s.status === 'behind' && s.todayDone === 0 ? '' : getEncouragement(info);

  const save = async (payload) => {
    setWaiting(null);
    setBusy(true);
    try {
      await addProgress({ task, userId, qty: payload.qty, note: payload.note, logDate: localDate() });
      setNote('');
      setQty(1);
      await onChanged();
    } catch (e) {
      setError(e.message || 'Không báo cáo được.');
    } finally {
      setBusy(false);
    }
  };

  const send = (amount) => {
    setError('');
    const n = Math.floor(Number(amount));
    if (!(n >= 1)) return setError('Số lượng phải từ 1 trở lên.');
    const check = validateFields([{ field: 'note', label: 'Ghi chú', value: note }]);
    if (!check.ok) return setError(check.errors[0].message);
    const payload = { qty: n, note };
    if (note.trim() && !noticeHiddenThisSession()) setWaiting(payload);
    else save(payload);
  };

  return (
    <article className="kpi-card p-3 text-sm">
      <p className="font-medium">{task.title}</p>
      <p className={s.status === 'overdue' ? 'text-rose-700 dark:text-rose-300' : 'text-kpi-muted'}>
        {`${STATUS_LABEL[s.status]}${s.status === 'overdue' ? `: còn thiếu ${s.shortQty}` : ''}`}
      </p>
      {/* YÊU CẦU (KPI2): thẻ Hôm nay cần X · Đã làm Y · Còn lại Z KPI2-MARK:50 */}
      <p className="font-medium">{todayLine(s)}</p>
      <p className="text-xs">{`Còn cả kỳ: ${s.leftQty} · Hạn ${String(task.due_date).slice(0, 10)}`}</p>
      {/* YÊU CẦU (KPI2): thanh tiến độ có hiệu ứng, huy hiệu KPI2-MARK:50 */}
      {/* YÊU CẦU (KPI2): trình đọc màn hình đọc được tiến độ KPI2-MARK:59 */}
      <div className="kpi-progress mt-2" role="progressbar" aria-label="Tiến độ" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <div className={`kpi-progress-fill ${pct >= 100 ? 'is-done' : ''}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="text-xs">{`${s.doneTotal}/${planned} (${pct}%)`}</p>
      {badges.map((b) => <span key={b.key} className="kpi-badge mt-1">{b.label}</span>)}
      {cheer ? <p className="mt-1">{cheer}</p> : null}
      {/* YÊU CẦU (KPI2): câu vượt và hụt chỉ tiêu lấy từ getEncouragement, không thêm câu riêng KPI2-MARK:50 */}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy} onClick={() => send(1)} className="min-h-touch rounded-xl border border-brand-700 px-3 font-semibold text-brand-700 dark:border-brand-100 dark:text-brand-100">{'+1'}</button>
        <input type="number" min={1} aria-label="Số lượng báo cáo" className={`${FIELD} w-20`} value={qty} onChange={(e) => setQty(e.target.value)} />
        <input aria-label="Ghi chú báo cáo" placeholder="Ghi chú, dùng #thẻ" className={`${FIELD} min-w-0 flex-1`} value={note} onChange={(e) => setNote(e.target.value)} />
        <button type="button" disabled={busy} onClick={() => send(qty)} className="min-h-touch rounded-xl bg-brand-700 px-3 text-white">{'Báo cáo'}</button>
      </div>
      {/* YÊU CẦU (KPI2): bấm nhãn để thêm vào ghi chú, gõ #nhãn mới để tự thêm KPI2-MARK:56 */}
      <div className="mt-2 flex flex-wrap gap-2">
        {tags.map((t) => (
          <button key={t} type="button" onClick={() => setNote((v) => addTag(v, t))} className="min-h-touch rounded-full border border-slate-300 px-3 text-xs dark:border-slate-600">{`#${t}`}</button>
        ))}
      </div>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{'Chỉ nhập nội dung không mật.'}</p>
      {error ? <p role="alert" className="text-rose-700 dark:text-rose-300">{error}</p> : null}
      <ConfirmNotice open={Boolean(waiting)} onCancel={() => setWaiting(null)} onConfirm={() => save(waiting)} />
    </article>
  );
}

export default function TodayPlan({ tasks, userId, onChanged }) {
  const today = localDate();
  const open = useMemo(() => (tasks || []).filter(isOpenTask), [tasks]);
  const from = useMemo(() => open.map(taskStart).sort()[0] || today, [open, today]);
  const [logs, setLogs] = useState([]);
  const [cfg, setCfg] = useState({});

  useEffect(() => {
    let alive = true;
    Promise.all([listProgress({ userId, from }), getScheduleSettings()])
      .then(([l, c]) => {
        if (alive) {
          setLogs(l);
          setCfg(c);
        }
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [userId, from, tasks]);

  const rows = open.map((task) => ({ task, s: scheduleForTask(task, logs, today, cfg) })).filter((r) => r.s);
  const alerts = buildAlerts({ tasks: open, logs, today, cfg });

  if (!rows.length) return null;
  return (
    <section className="mt-4 space-y-2">
      <h2 className="text-sm font-semibold">{'Kế hoạch hôm nay'}</h2>
      {alerts.length ? (
        <ul className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">
          {alerts.map((a, i) => <li key={`${a.taskId}-${a.type}-${i}`}>{`${a.title}: ${a.text}`}</li>)}
        </ul>
      ) : null}
      {/* YÊU CẦU (KPI2): truyền nhãn nhanh KPI2-MARK:56 */}
      {rows.map(({ task, s }) => <PlanCard key={task.id} task={task} s={s} userId={userId} onChanged={onChanged} tags={quickTags(logs)} />)}
    </section>
  );
}
