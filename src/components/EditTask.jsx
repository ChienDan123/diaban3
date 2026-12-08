// YÊU CẦU (KPI): hộp sửa đầu việc, có cảnh báo nội dung KPI-MARK:68
import { useState } from 'react';
import ConfirmNotice, { noticeHiddenThisSession } from './ConfirmNotice.jsx';
import { validateFields } from '../lib/sensitive.js';
import { buildEditPatch, isLocked } from '../lib/taskView.js';

const FIELD = 'mt-1 min-h-touch w-full rounded-xl border border-slate-300 px-3 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900';

export default function EditTask({ task, isManager, onClose, onSave }) {
  const locked = isLocked(task, isManager);
  const [form, setForm] = useState({
    title: task.title || '',
    planned_qty: task.planned_qty,
    due_date: String(task.due_date || '').slice(0, 10),
    note: task.note || '',
    quality_level: task.quality_level || 'ok'
  });
  const [error, setError] = useState('');
  const [waiting, setWaiting] = useState(null);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = (e) => {
    e.preventDefault();
    const check = validateFields([
      { field: 'title', label: 'Tiêu đề', value: form.title },
      { field: 'note', label: 'Ghi chú', value: form.note }
    ]);
    if (!check.ok) return setError(check.errors[0].message);
    const patch = buildEditPatch(task, form, locked);
    if (noticeHiddenThisSession()) onSave(patch);
    else setWaiting(patch);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center overflow-y-auto bg-slate-900/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label="Sửa đầu việc">
      <form onSubmit={submit} className="w-full max-w-md space-y-2 rounded-2xl bg-white p-5 text-sm dark:bg-slate-800">
        <h2 className="text-base font-semibold">{'Sửa đầu việc'}</h2>
        <label className="block">{'Tiêu đề'}
          <input className={FIELD} value={form.title} onChange={set('title')} disabled={locked} />
        </label>
        <label className="block">{'Số lượng'}
          <input type="number" min={1} className={FIELD} value={form.planned_qty} onChange={set('planned_qty')} disabled={locked} />
        </label>
        <label className="block">{'Hạn hoàn thành'}
          <input type="date" className={FIELD} value={form.due_date} onChange={set('due_date')} disabled={locked} />
        </label>
        <label className="block">{'Mức chất lượng'}
          <select className={FIELD} value={form.quality_level} onChange={set('quality_level')}>
            <option value="ok">{'Đảm bảo'}</option>
            <option value="exceed">{'Vượt mức'}</option>
          </select>
        </label>
        <label className="block">{'Ghi chú'}
          <input className={FIELD} value={form.note} onChange={set('note')} />
        </label>
        {error ? <p role="alert" className="text-rose-700 dark:text-rose-300">{error}</p> : null}
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="min-h-touch flex-1 rounded-xl border border-slate-300 dark:border-slate-600">{'Hủy'}</button>
          <button type="submit" className="min-h-touch flex-1 rounded-xl bg-brand-700 text-white">{'Lưu'}</button>
        </div>
      </form>
      <ConfirmNotice open={Boolean(waiting)} onCancel={() => setWaiting(null)} onConfirm={() => onSave(waiting)} />
    </div>
  );
}
