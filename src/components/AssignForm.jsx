// YÊU CẦU (KPI): giao việc theo danh mục cho nhiều người KPI-MARK:64
import { useEffect, useState } from 'react';
import ConfirmNotice, { noticeHiddenThisSession } from './ConfirmNotice.jsx';
import { listCatalog, insertTasks } from '../lib/data.js';
import { validateFields } from '../lib/sensitive.js';
import { buildAssignRows } from '../lib/planning.js';
// YÊU CẦU (NC): giao việc tự tạo kế hoạch chia ngày cho từng người NC-MARK:60
import { attachTasksToPlans } from '../lib/ncdata.js';
import { localDate } from '../lib/taskActions.js';

const FIELD = 'mt-1 min-h-touch w-full rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900';

export default function AssignForm({ members, managerId, onDone }) {
  const [catalog, setCatalog] = useState([]);
  const [itemId, setItemId] = useState('');
  const [memberIds, setMemberIds] = useState([]);
  const [qty, setQty] = useState(1);
  const [dueDate, setDueDate] = useState(localDate());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [waiting, setWaiting] = useState(null);

  useEffect(() => {
    listCatalog('shared', { userId: managerId }).then(setCatalog).catch((e) => setError(e.message));
  }, [managerId]);

  const save = async (rows) => {
    setWaiting(null);
    try {
      const made = await insertTasks(rows);
      // YÊU CẦU (NC): gắn từng việc vào kế hoạch tháng của người nhận, lỗi không chặn việc giao NC-MARK:60
      await attachTasksToPlans(made, catalog).catch(() => {});
      setMemberIds([]);
      setNote('');
      await onDone('Đã giao việc.');
    } catch (e) {
      setError(e.message || 'Không giao được.');
    }
  };

  const submit = (e) => {
    e.preventDefault();
    setError('');
    const item = catalog.find((c) => c.id === itemId);
    if (!item || !memberIds.length || !dueDate) return setError('Vui lòng chọn danh mục, người nhận và hạn.');
    const check = validateFields([{ field: 'note', label: 'Ghi chú', value: note }]);
    if (!check.ok) return setError(check.errors[0].message);
    const rows = buildAssignRows({ item, memberIds, qty, dueDate, note, managerId });
    if (noticeHiddenThisSession()) save(rows);
    else setWaiting(rows);
  };

  const toggle = (id) => setMemberIds((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

  return (
    <section className="mt-6">
      <h2 className="text-base font-semibold">{'Giao việc'}</h2>
      <form onSubmit={submit} className="mt-2 space-y-2">
        <fieldset className="flex flex-wrap gap-3 text-sm">
          <legend>{'Người nhận'}</legend>
          {members.map((m) => (
            <label key={m.id} className="flex min-h-touch items-center gap-2">
              <input type="checkbox" className="h-5 w-5" checked={memberIds.includes(m.id)} onChange={() => toggle(m.id)} />
              <span>{m.full_name}</span>
            </label>
          ))}
        </fieldset>
        <label className="block text-sm">{'Danh mục'}
          <select className={FIELD} value={itemId} onChange={(e) => setItemId(e.target.value)}>
            <option value="">{'Chọn'}</option>
            {catalog.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="block text-sm">{'Số lượng'}
          <input type="number" min={1} className={FIELD} value={qty} onChange={(e) => setQty(e.target.value)} />
        </label>
        <label className="block text-sm">{'Hạn hoàn thành'}
          <input type="date" className={FIELD} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </label>
        <label className="block text-sm">{'Ghi chú'}
          <input className={FIELD} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        {error ? <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p> : null}
        <button type="submit" className="min-h-touch w-full rounded-xl bg-brand-700 px-4 text-sm font-medium text-white">{'Giao'}</button>
      </form>
      <ConfirmNotice open={Boolean(waiting)} onCancel={() => setWaiting(null)} onConfirm={() => save(waiting)} />
    </section>
  );
}
