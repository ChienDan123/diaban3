// YÊU CẦU (KPI): thêm việc nhanh từ danh mục, có việc phát sinh và cảnh báo nội dung KPI-MARK:42
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import ConfirmNotice, { noticeHiddenThisSession } from '../components/ConfirmNotice.jsx';
import { listCatalog, insertTasks, insertCatalog } from '../lib/data.js';
import { validateFields } from '../lib/sensitive.js';

// YÊU CẦU (KPI): ngày theo giờ máy KPI-MARK:44
import { localDate, periodOf } from '../lib/taskActions.js';
const isoDate = (d) => localDate(d);

export default function ThemNhanh() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [catalog, setCatalog] = useState([]);
  const [mode, setMode] = useState('fromCatalog'); // fromCatalog | extra
  const [catalogId, setCatalogId] = useState('');
  const [qty, setQty] = useState(1);
  const [dueDate, setDueDate] = useState(isoDate(new Date()));
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [showNotice, setShowNotice] = useState(false);
  const [pendingPayload, setPendingPayload] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      if (!profile) return;
      const shared = await listCatalog('shared', { userId: profile.id });
      const personal = await listCatalog('personal', { userId: profile.id });
      // YÊU CẦU (KPI): mục chờ duyệt không được dùng để tạo việc KPI-MARK:42
      setCatalog([...shared.filter((c) => !c.hidden), ...personal.filter((c) => c.status === 'approved')]);
    })();
  }, [profile?.id]);

  const selected = catalog.find((c) => c.id === catalogId);

  const buildPayload = () => {
    // YÊU CẦU (KPI): kỳ chấm theo tháng của hạn KPI-MARK:44
    const period = periodOf(dueDate || localDate());
    if (mode === 'fromCatalog') {
      if (!selected) return { err: 'Vui lòng chọn một mục trong danh mục.' };
      return {
        task: {
          catalog_item_id: selected.id,
          title: selected.name,
          product_label: selected.product_label || '',
          base_points: selected.base_points,
          planned_qty: qty,
          done_qty: 0, on_time_qty: 0, late_qty: 0,
          assignee_id: profile.id, assigned_by: null, created_by: profile.id,
          period_month: period, due_date: dueDate,
          status: 'planned', quality_level: 'ok', rework_count: 0, reminder_count: 0,
          note, source: 'self', template_id: null, deleted_at: null, completed_at: null
        }
      };
    }
    if (!title.trim()) return { err: 'Vui lòng nhập tiêu đề việc phát sinh.' };
    return {
      extra: {
        scope: 'personal', owner_id: profile.id,
        name: title.trim(), product_label: title.trim(),
        base_points: 50, unit_label: 'lần',
        // YÊU CẦU (KPI): giữ hạn, số lượng, ghi chú chờ duyệt KPI-MARK:59
        recurrence: null, default_qty: qty, request: { due_date: dueDate, qty, note },
        active: true, source_item_id: null, status: 'pending'
      }
    };
  };

  // YÊU CẦU (KPI): nhận dữ liệu trực tiếp, không đọc state cũ KPI-MARK:44
  const doSave = async (direct) => {
    setError('');
    const payload = direct || pendingPayload;
    setPendingPayload(null);
    setShowNotice(false);
    if (!payload) return;
    setSaving(true);
    try {
      if (payload.task) {
        await insertTasks([payload.task]);
      } else if (payload.extra) {
        await insertCatalog(payload.extra);
      }
      navigate('/cong-viec');
    } catch (e) {
      setError(e.message || 'Không lưu được. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    setError('');
    const built = buildPayload();
    if (built.err) { setError(built.err); return; }
    // Kiểm tra nội dung định danh
    const fields = mode === 'fromCatalog'
      ? [{ field: 'note', label: 'Ghi chú', value: note }]
      : [{ field: 'title', label: 'Tiêu đề', value: title }, { field: 'note', label: 'Ghi chú', value: note }];
    const check = validateFields(fields);
    if (!check.ok) { setError(check.errors[0].message); return; }
    if (noticeHiddenThisSession()) {
      // YÊU CẦU (KPI): lưu ngay đúng dữ liệu vừa nhập KPI-MARK:44
      doSave(built);
    } else {
      setPendingPayload(built);
      setShowNotice(true);
    }
  };

  return (
    <main className="mx-auto w-full max-w-2xl p-4">
      <h1 className="text-xl font-semibold">Thêm việc nhanh</h1>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => setMode('fromCatalog')}
          className={`min-h-touch flex-1 rounded-xl border px-3 text-sm ${mode === 'fromCatalog' ? 'border-brand-700 bg-brand-50 dark:bg-slate-800' : 'border-slate-300 dark:border-slate-600'}`}
        >
          Từ danh mục
        </button>
        <button
          type="button"
          onClick={() => setMode('extra')}
          className={`min-h-touch flex-1 rounded-xl border px-3 text-sm ${mode === 'extra' ? 'border-brand-700 bg-brand-50 dark:bg-slate-800' : 'border-slate-300 dark:border-slate-600'}`}
        >
          Việc phát sinh ngoài danh mục
        </button>
      </div>

      <form onSubmit={onSubmit} className="mt-4 space-y-3">
        {mode === 'extra' ? (
          <label className="block text-sm">
            {'Số lượng việc phát sinh'}
            <input type="number" min={1} className="mt-1 min-h-touch w-full rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900" value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} />
          </label>
        ) : null}
        {mode === 'fromCatalog' ? (
          <>
            <label className="block text-sm">
              Chọn danh mục
              <select
                className="mt-1 min-h-touch w-full rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900"
                value={catalogId}
                onChange={(e) => setCatalogId(e.target.value)}
              >
                <option value="">— Chọn —</option>
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.base_points} điểm)</option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              Số lượng
              <input
                type="number" min={1}
                className="mt-1 min-h-touch w-full rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900"
                value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
              />
            </label>
          </>
        ) : (
          <label className="block text-sm">
            Tiêu đề việc phát sinh (chờ quản lý duyệt)
            <input
              type="text"
              className="mt-1 min-h-touch w-full rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900"
              value={title} onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Bổ sung phụ lục báo cáo"
            />
          </label>
        )}

        <label className="block text-sm">
          Hạn hoàn thành
          <input
            type="date"
            className="mt-1 min-h-touch w-full rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900"
            value={dueDate} onChange={(e) => setDueDate(e.target.value)}
          />
        </label>

        <label className="block text-sm">
          Ghi chú
          <textarea
            rows={2}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-900"
            value={note} onChange={(e) => setNote(e.target.value)}
          />
        </label>

        {error ? <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-200">{error}</p> : null}

        <button
          type="submit"
          disabled={saving}
          className="min-h-touch w-full rounded-xl bg-brand-700 px-4 text-sm font-medium text-white disabled:opacity-60"
        >
          {saving ? 'Đang lưu…' : 'Lưu'}
        </button>
      </form>

      <ConfirmNotice open={showNotice} onCancel={() => { setShowNotice(false); setPendingPayload(null); }} onConfirm={doSave} />
    </main>
  );
}
