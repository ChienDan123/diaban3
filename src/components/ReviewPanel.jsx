// YÊU CẦU (KPI): việc trễ theo người, ghi sửa lại, bị nhắc, mức chất lượng KPI-MARK:62
import { useState } from 'react';
import { updateTask, logEvent } from '../lib/data.js';
import { reviewList, reviewPatch } from '../lib/review.js';
import { localDate } from '../lib/taskActions.js';

const FIELD = 'mt-1 min-h-touch w-full rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900';
const BUTTON = 'min-h-touch rounded-xl border border-slate-300 px-3 text-xs dark:border-slate-600';

export default function ReviewPanel({ members, tasks, managerId, onDone }) {
  const [memberId, setMemberId] = useState('');
  const [month, setMonth] = useState(localDate().slice(0, 7));
  const list = memberId ? reviewList(tasks, memberId, localDate(), month) : [];

  const save = async (task, patch, type) => {
    try {
      await updateTask(task.id, patch);
      await logEvent({ task_id: task.id, actor_id: managerId, type, delta_qty: 0, note: '' });
      await onDone('Đã ghi nhận.');
    } catch (e) {
      await onDone(e.message || 'Không lưu được.');
    }
  };
  const count = (task, field, delta, type) => save(task, reviewPatch(task, field, delta), delta > 0 ? type : 'edit');

  return (
    <section className="mt-6 space-y-2 text-sm">
      <h2 className="text-base font-semibold">{'Rà soát việc theo người'}</h2>
      <label className="block">{'Thành viên'}
        <select className={FIELD} value={memberId} onChange={(e) => setMemberId(e.target.value)}>
          <option value="">{'Chọn'}</option>
          {members.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
        </select>
      </label>
      <label className="block">{'Tháng'}
        <input type="month" className={FIELD} value={month} onChange={(e) => setMonth(e.target.value)} />
      </label>
      {memberId && !list.length ? <p>{'Không có việc.'}</p> : null}
      {list.map((t) => (
        <article key={t.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
          <p className="font-medium">{t.title}</p>
          <p className={t.late ? 'text-rose-700 dark:text-rose-300' : ''}>
            {`${t.late ? 'Đang trễ. ' : ''}Hạn ${String(t.due_date || '').slice(0, 10)}; ${t.done_qty}/${t.planned_qty}; sửa ${t.rework_count || 0}; nhắc ${t.reminder_count || 0}`}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={BUTTON} onClick={() => count(t, 'rework_count', 1, 'rework')}>{'Cần sửa lại'}</button>
            <button type="button" className={BUTTON} onClick={() => count(t, 'reminder_count', 1, 'reminder')}>{'Bị nhắc'}</button>
            <button type="button" className={BUTTON} onClick={() => count(t, 'rework_count', -1, 'rework')}>{'Bớt 1 lần sửa'}</button>
            <button type="button" className={BUTTON} onClick={() => count(t, 'reminder_count', -1, 'reminder')}>{'Bớt 1 lần nhắc'}</button>
            <button type="button" className={BUTTON} aria-pressed={t.quality_level === 'exceed'} onClick={() => save(t, { quality_level: t.quality_level === 'exceed' ? 'ok' : 'exceed' }, 'edit')}>
              {t.quality_level === 'exceed' ? 'Bỏ vượt mức' : 'Vượt mức'}
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}
