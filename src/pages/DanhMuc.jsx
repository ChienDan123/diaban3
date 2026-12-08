// YÊU CẦU (KPI): ba tab danh mục, bật/tắt, nhân bản, đưa vào dùng chung KPI-MARK:53
import { useEffect, useState } from 'react';
import { Check, Copy, EyeOff, Eye, ArrowUpRight, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import ConfirmNotice, { noticeHiddenThisSession } from '../components/ConfirmNotice.jsx';
import {
  listCatalog, insertCatalog, updateCatalog, setSharedHidden,
  cloneToPersonal, promoteToShared, decideCatalog, generateRecurring
} from '../lib/data.js';
// YÊU CẦU (KPI): đặt lặp lại cho mục riêng KPI-MARK:57
import { buildRecurrence } from '../lib/planning.js';
import { localDate } from '../lib/taskActions.js';
import { validateFields } from '../lib/sensitive.js';
// YÊU CẦU (KPI): sửa danh mục, nhãn nhóm điểm KPI-MARK:56
import { catalogGroup } from '../lib/scoring.js';
import { canEditItem, toForm } from '../lib/catalogForm.js';

export default function DanhMuc() {
  const { profile, isManager } = useAuth();
  const [tab, setTab] = useState('shared');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: '', product_label: '', base_points: 50, unit_label: 'lần', default_qty: 1 });
  const [error, setError] = useState('');
  const [showNotice, setShowNotice] = useState(false);
  const [pendingSave, setPendingSave] = useState(null);
  const [editing, setEditing] = useState(null);
  const [stopped, setStopped] = useState(null);
  const blank = { name: '', product_label: '', base_points: 50, unit_label: 'lần', default_qty: 1 };
  const startEdit = (item) => {
    setEditing(item);
    setForm(toForm(item));
    document.getElementById('catalog-form')?.scrollIntoView();
  };
  const cancelEdit = () => {
    setEditing(null);
    setForm(blank);
  };
  const stopUsing = async (item) => {
    await updateCatalog(item.id, { active: false });
    setStopped(item);
    await reload();
  };
  const undoStop = async () => {
    const item = stopped;
    setStopped(null);
    await updateCatalog(item.id, { active: true });
    await reload();
  };

  const reload = async () => {
    if (!profile) return;
    setLoading(true);
    try {
      // YÊU CẦU (KPI): quản lý thấy mục riêng của thành viên KPI-MARK:55
      const data = await listCatalog(tab, { userId: profile.id, allPersonal: isManager });
      setItems(data);
    } finally { setLoading(false); }
  };
  useEffect(() => { reload(); /* eslint-disable-next-line */ }, [tab, profile?.id]);

  const toggleShared = async (item) => {
    await setSharedHidden(profile.id, item.id, !item.hidden);
    setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, hidden: !x.hidden } : x)));
  };
  const doClone = async (item) => { await cloneToPersonal(item, profile.id); await reload(); };
  const doPromote = async (item) => { await promoteToShared(item, profile.id); await reload(); };
  const doDecide = async (item, status) => { await decideCatalog(item.id, status); await reload(); };

  const submitNew = (e) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim()) { setError('Vui lòng nhập tên danh mục.'); return; }
    const check = validateFields([
      { field: 'name', label: 'Tên danh mục', value: form.name },
      { field: 'product_label', label: 'Nhãn sản phẩm', value: form.product_label }
    ]);
    if (!check.ok) { setError(check.errors[0].message); return; }
    // YÊU CẦU (KPI): quản lý thêm được mục chung, sửa được mục cũ KPI-MARK:56
    const fields = {
      name: form.name.trim(), product_label: form.product_label.trim(),
      base_points: Math.max(1, Math.min(100, Number(form.base_points) || 50)),
      unit_label: form.unit_label.trim() || 'lần',
      recurrence: buildRecurrence(form), default_qty: Math.max(1, Number(form.default_qty) || 1)
    };
    const scope = isManager && tab === 'shared' ? 'shared' : 'personal';
    const payload = editing
      ? { id: editing.id, patch: fields }
      : { ...fields, scope, owner_id: scope === 'shared' ? null : profile.id, active: true, source_item_id: null, status: 'approved' };
    if (noticeHiddenThisSession()) { saveNow(payload); }
    else { setPendingSave(payload); setShowNotice(true); }
  };
  const saveNow = async (payload) => {
    setShowNotice(false);
    const p = payload || pendingSave;
    setPendingSave(null);
    if (!p) return;
    try {
      // YÊU CẦU (KPI): sinh việc ngay cho tháng này KPI-MARK:57
      if (p.id) {
        await updateCatalog(p.id, p.patch);
      } else {
        const row = await insertCatalog(p);
        if (row.recurrence && row.scope === 'personal') await generateRecurring(row, profile.id, localDate().slice(0, 7));
      }
      cancelEdit();
      await reload();
    } catch (e) {
      setError(e.message || 'Không lưu được.');
    }
  };

  return (
    <main className="mx-auto w-full max-w-3xl p-4">
      <h1 className="text-xl font-semibold">Danh mục</h1>

      <div className="mt-3 flex flex-wrap gap-2">
        {[
          ['shared', 'Dùng chung'],
          ['personal', 'Của tôi'],
          ['pending', 'Chờ duyệt']
        ].map(([k, label]) => (
          <button
            key={k} type="button" onClick={() => setTab(k)}
            className={`min-h-touch rounded-xl border px-3 text-sm ${tab === k ? 'border-brand-700 bg-brand-50 dark:bg-slate-800' : 'border-slate-300 dark:border-slate-600'}`}
          >{label}</button>
        ))}
      </div>

      {loading ? (
        <div className="mt-4 space-y-2" aria-busy="true">
          {[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-700" />)}
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {items.length === 0 && <li className="text-sm text-slate-500">Chưa có mục nào.</li>}
          {items.map((item) => (
            <li key={item.id} className="rounded-2xl border border-slate-200 p-3 dark:border-slate-700">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium">{item.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {`${item.product_label || '—'} · ${item.base_points} điểm (${catalogGroup(item.base_points)}) · ${item.unit_label || 'lần'}`}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  {tab !== 'pending' && canEditItem(item, profile.id, isManager) && (
                    <>
                      <button type="button" onClick={() => startEdit(item)} className="min-h-touch rounded-xl border border-slate-300 px-2 text-xs dark:border-slate-600">{'Sửa'}</button>
                      <button type="button" onClick={() => stopUsing(item)} className="min-h-touch rounded-xl border border-rose-400 px-2 text-xs">{'Ngừng dùng'}</button>
                    </>
                  )}
                  {tab === 'shared' && (
                    <button type="button" onClick={() => toggleShared(item)} className="min-h-touch rounded-xl border border-slate-300 px-2 text-xs dark:border-slate-600" aria-label={item.hidden ? 'Bật dùng' : 'Ẩn'}>
                      {item.hidden ? <Eye size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />}
                    </button>
                  )}
                  {tab === 'shared' && (
                    <button type="button" onClick={() => doClone(item)} className="min-h-touch rounded-xl border border-slate-300 px-2 text-xs dark:border-slate-600" aria-label="Nhân bản">
                      <Copy size={14} aria-hidden="true" />
                    </button>
                  )}
                  {tab === 'personal' && isManager && item.owner_id !== profile.id && (
                    <button type="button" onClick={() => doPromote(item)} className="min-h-touch rounded-xl border border-emerald-400 px-2 text-xs text-emerald-700 dark:text-emerald-300" aria-label="Đưa vào dùng chung">
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </button>
                  )}
                  {tab === 'pending' && isManager && (
                    <>
                      <button type="button" onClick={() => doDecide(item, 'approved')} className="min-h-touch rounded-xl bg-emerald-600 px-2 text-xs text-white" aria-label="Duyệt">
                        <Check size={14} aria-hidden="true" />
                      </button>
                      <button type="button" onClick={() => doDecide(item, 'rejected')} className="min-h-touch rounded-xl bg-rose-600 px-2 text-xs text-white" aria-label="Từ chối">
                        <X size={14} aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {stopped ? (
        <button type="button" onClick={undoStop} className="mt-3 min-h-touch text-sm underline">{`Đã ngừng dùng "${stopped.name}". Hoàn tác`}</button>
      ) : null}
      <h2 id="catalog-form" className="mt-6 text-base font-semibold">
        {editing ? `Đang sửa: ${editing.name}` : isManager && tab === 'shared' ? 'Thêm mục dùng chung' : 'Thêm mục riêng'}
      </h2>
      {editing ? <button type="button" onClick={cancelEdit} className="min-h-touch text-sm underline">{'Hủy sửa'}</button> : null}
      <form onSubmit={submitNew} className="mt-2 space-y-2">
        <input
          className="min-h-touch w-full rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900"
          placeholder="Tên danh mục" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <div className="grid gap-2 sm:grid-cols-3">
          <input className="min-h-touch rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900" placeholder="Nhãn sản phẩm" value={form.product_label} onChange={(e) => setForm({ ...form, product_label: e.target.value })} />
          <input type="number" min={1} max={100} className="min-h-touch rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900" placeholder="Điểm chuẩn" value={form.base_points} onChange={(e) => setForm({ ...form, base_points: e.target.value })} />
          <input className="min-h-touch rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900" placeholder="Đơn vị" value={form.unit_label} onChange={(e) => setForm({ ...form, unit_label: e.target.value })} />
        </div>
        {error ? <p role="alert" className="rounded-xl bg-rose-50 p-2 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-200">{error}</p> : null}
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-sm">{'Lặp lại'}
            <select className="mt-1 min-h-touch w-full rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900" value={form.freq || 'none'} onChange={(e) => setForm({ ...form, freq: e.target.value })}>
              <option value="none">{'Không lặp'}</option>
              <option value="weekly">{'Hằng tuần'}</option>
              <option value="monthly">{'Hằng tháng'}</option>
            </select>
          </label>
          <label className="text-sm">{'Thứ (1 là Thứ Hai, 7 là Chủ Nhật) hoặc ngày trong tháng'}
            <input type="number" min={1} max={31} className="mt-1 min-h-touch w-full rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900" value={form.day || 1} onChange={(e) => setForm({ ...form, day: e.target.value })} />
          </label>
        </div>
        <button type="submit" className="min-h-touch rounded-xl bg-brand-700 px-4 text-sm font-medium text-white">{editing ? 'Lưu thay đổi' : 'Thêm'}</button>
      </form>

      <ConfirmNotice open={showNotice} onCancel={() => { setShowNotice(false); setPendingSave(null); }} onConfirm={() => saveNow()} />
    </main>
  );
}
