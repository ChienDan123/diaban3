// YÊU CẦU (NC): kế hoạch tuần/tháng, chọn nhanh từ danh mục, sao chép kỳ trước, cài đặt ngày làm việc NC-MARK:41
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import ConfirmNotice, { noticeHiddenThisSession } from '../components/ConfirmNotice.jsx';
import { listCatalog, listProfiles } from '../lib/data.js';
import {
  // YÊU CẦU (KPI2): thêm tiêu đề kế hoạch KPI2-MARK:54
  findPlan, listPlanItems, addPlanEntry, removePlanItem, copyPreviousPlan, getScheduleSettings, saveScheduleSettings, setPlanTitle
} from '../lib/ncdata.js';
import { periodRange, previousRange, nextRange, previewSchedule } from '../lib/progress.js';
import { toDayNumber } from '../lib/schedule.js';
import { validateFields } from '../lib/sensitive.js';
import { localDate } from '../lib/taskActions.js';

const FIELD = 'mt-1 min-h-touch w-full rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900';
// YÊU CẦU (KPI2): ngày bắt đầu và ngày làm việc riêng KPI2-MARK:54
const BLANK = { catalogId: '', title: '', qty: 1, deadline: '', note: '', startDate: '', workdays: [] };
const DAYS = [[1, 'T2'], [2, 'T3'], [3, 'T4'], [4, 'T5'], [5, 'T6'], [6, 'T7'], [7, 'CN']];

export default function KeHoach() {
  const { profile, isManager } = useAuth();
  const today = localDate();
  const [type, setType] = useState('week');
  const [anchor, setAnchor] = useState(today);
  const [ownerId, setOwnerId] = useState(profile.id);
  const [people, setPeople] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [items, setItems] = useState([]);
  const [cfg, setCfg] = useState({});
  const [form, setForm] = useState(BLANK);
  const [holidayText, setHolidayText] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [waiting, setWaiting] = useState(null);
  const range = periodRange(type, anchor);

  // YÊU CẦU (KPI2): nạp và lưu tiêu đề kế hoạch KPI2-MARK:54
  const [planTitle, setTitleText] = useState('');
  const load = async () => {
    const plan = await findPlan(ownerId, type, range.start);
    setTitleText((plan && plan.title) || '');
    setItems(plan ? await listPlanItems(plan.id) : []);
  };
  const saveTitle = async () => {
    setError('');
    const check = validateFields([{ field: 'title', label: 'Tiêu đề kế hoạch', value: planTitle }]);
    if (!check.ok) return setError(check.errors[0].message);
    try {
      await setPlanTitle(ownerId, type, range, planTitle);
      setMessage('Đã lưu tiêu đề.');
    } catch (e) {
      setError(e.message || 'Không lưu được.');
    }
  };

  useEffect(() => {
    load().catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId, type, range.start]);

  useEffect(() => {
    (async () => {
      const [shared, personal, c] = await Promise.all([
        listCatalog('shared', { userId: profile.id }), listCatalog('personal', { userId: profile.id }), getScheduleSettings()
      ]);
      setCatalog([...shared.filter((x) => !x.hidden), ...personal.filter((x) => x.status === 'approved')]);
      setCfg(c);
      setHolidayText(c.holidays.join('\n'));
      if (isManager) setPeople((await listProfiles()).filter((p) => p.active !== false));
    })().catch((e) => setError(e.message));
  }, [profile.id, isManager]);

  const save = async (payload) => {
    setWaiting(null);
    try {
      await addPlanEntry({ ownerId, type, range, createdBy: profile.id, ...payload });
      setForm(BLANK);
      setMessage('Đã thêm vào kế hoạch.');
      await load();
    } catch (e) {
      setError(e.message || 'Không lưu được.');
    }
  };

  const submit = (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    const item = catalog.find((c) => c.id === form.catalogId) || null;
    const title = item ? item.name : form.title.trim();
    const qty = Math.floor(Number(form.qty));
    const deadline = form.deadline || range.end;
    if (!title) return setError('Vui lòng chọn danh mục hoặc nhập tên việc.');
    if (!(qty >= 1)) return setError('Chỉ tiêu phải từ 1 trở lên.');
    if (deadline < range.start || deadline > range.end) return setError('Hạn phải nằm trong kỳ đang xem.');
    // YÊU CẦU (KPI2): ngày bắt đầu trong kỳ và không sau hạn KPI2-MARK:54
    if (form.startDate && (form.startDate < range.start || form.startDate > deadline)) return setError('Ngày bắt đầu phải nằm trong kỳ và không sau hạn.');
    const check = validateFields([
      { field: 'title', label: 'Tên việc', value: title },
      { field: 'note', label: 'Ghi chú', value: form.note }
    ]);
    if (!check.ok) return setError(check.errors[0].message);
    // YÊU CẦU (KPI2): gửi ngày bắt đầu và ngày làm việc riêng KPI2-MARK:54
    const payload = { catalogItem: item, title, unitLabel: item ? item.unit_label : '', qty, deadline, note: form.note.trim(), startDate: form.startDate || undefined, workdays: form.workdays };
    if (noticeHiddenThisSession()) save(payload);
    else setWaiting(payload);
  };

  const copyPrev = async () => {
    setError('');
    try {
      const n = await copyPreviousPlan({ ownerId, type, range, catalog, createdBy: profile.id });
      setMessage(n ? `Đã sao chép ${n} mục từ kỳ trước.` : 'Kỳ trước không có mục nào cần sao chép.');
      await load();
    } catch (e) {
      setError(e.message || 'Không sao chép được.');
    }
  };

  const remove = async (id) => {
    try {
      await removePlanItem(id);
      await load();
    } catch (e) {
      setError(e.message || 'Không xóa được.');
    }
  };

  const toggleDay = (n) => {
    const set = new Set(cfg.workdays);
    if (set.has(n)) set.delete(n);
    else set.add(n);
    setCfg({ ...cfg, workdays: [...set] });
  };

  const saveSettings = async () => {
    setError('');
    const holidays = holidayText.split(/\s+/).filter(Boolean);
    try {
      holidays.forEach(toDayNumber);
      const clean = await saveScheduleSettings({ workdays: cfg.workdays, holidays });
      setCfg(clean);
      setHolidayText(clean.holidays.join('\n'));
      setMessage('Đã lưu ngày làm việc.');
      await load();
    } catch (e) {
      setError(e.message === 'Ngày không hợp lệ.' ? 'Ngày nghỉ phải ở dạng YYYY-MM-DD, mỗi ngày một dòng.' : e.message || 'Không lưu được.');
    }
  };

  return (
    <main className="mx-auto w-full max-w-3xl p-4 text-sm">
      <h1 className="text-xl font-semibold">{'Kế hoạch'}</h1>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {[['week', 'Tuần'], ['month', 'Tháng']].map(([k, label]) => (
          <button key={k} type="button" onClick={() => setType(k)} className={`min-h-touch rounded-xl border px-3 ${type === k ? 'border-brand-700 bg-brand-50 dark:bg-slate-800' : 'border-slate-300 dark:border-slate-600'}`}>{label}</button>
        ))}
        <button type="button" onClick={() => setAnchor(previousRange(type, range.start).start)} className="min-h-touch rounded-xl border border-slate-300 px-3 dark:border-slate-600">{'Kỳ trước'}</button>
        <button type="button" onClick={() => setAnchor(nextRange(type, range.end).start)} className="min-h-touch rounded-xl border border-slate-300 px-3 dark:border-slate-600">{'Kỳ sau'}</button>
        <span>{`${range.start} đến ${range.end}`}</span>
      </div>

      {isManager ? (
        <label className="mt-3 block">{'Kế hoạch của'}
          <select className={FIELD} value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
            <option value={profile.id}>{'Tôi'}</option>
            {people.filter((p) => p.id !== profile.id).map((p) => <option key={p.id} value={p.id}>{p.full_name || p.username}</option>)}
          </select>
        </label>
      ) : null}

      {/* YÊU CẦU (KPI2): tiêu đề kế hoạch KPI2-MARK:55 */}
      <label className="mt-3 block">{'Tiêu đề kế hoạch'}
        <input className={FIELD} value={planTitle} onChange={(e) => setTitleText(e.target.value)} />
      </label>
      <button type="button" onClick={saveTitle} className="mt-2 min-h-touch rounded-xl border border-slate-300 px-3 dark:border-slate-600">{'Lưu tiêu đề'}</button>

      <ul className="mt-4 space-y-2">
        {items.length === 0 && <li className="text-slate-600 dark:text-slate-300">{'Chưa có mục nào trong kỳ này.'}</li>}
        {items.map((it) => {
          // YÊU CẦU (KPI2): chia theo lịch riêng của dòng KPI2-MARK:54
          const s = previewSchedule({ target: it.target_qty, deadline: it.deadline, range, today, cfg, startDate: it.start_date, workdays: it.workdays });
          return (
            <li key={it.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <p className="font-medium">{it.title}</p>
              <p>{`Chỉ tiêu ${it.target_qty} ${it.unit_label || 'mục'} · hạn ${String(it.deadline || '').slice(0, 10)}${it.task_id ? '' : ' · chưa gắn đầu việc'}`}</p>
              <p className="text-slate-600 dark:text-slate-300">{`Chia theo tuần: ${s.weeklyPlan.map((w) => w.qty).join(' · ') || '—'}`}</p>
              <button type="button" onClick={() => remove(it.id)} className="mt-1 min-h-touch rounded-xl border border-rose-400 px-3">{'Bỏ khỏi kế hoạch'}</button>
            </li>
          );
        })}
      </ul>

      <button type="button" onClick={copyPrev} className="mt-3 min-h-touch rounded-xl border border-slate-300 px-3 dark:border-slate-600">{'Sao chép kế hoạch kỳ trước'}</button>

      <h2 className="mt-6 text-base font-semibold">{'Thêm mục'}</h2>
      <form onSubmit={submit} className="mt-2 space-y-2">
        <label className="block">{'Danh mục'}
          <select className={FIELD} value={form.catalogId} onChange={(e) => setForm({ ...form, catalogId: e.target.value })}>
            <option value="">{'Không chọn (nhập tên việc)'}</option>
            {catalog.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        {!form.catalogId ? (
          <label className="block">{'Tên việc'}
            <input className={FIELD} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </label>
        ) : null}
        <label className="block">{'Chỉ tiêu'}
          <input type="number" min={1} className={FIELD} value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} />
        </label>
        {/* YÊU CẦU (KPI2): ngày bắt đầu và ngày làm việc riêng KPI2-MARK:55 */}
        <label className="block">{'Ngày bắt đầu (không bắt buộc)'}
          <input type="date" className={FIELD} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
        </label>
        <fieldset className="flex flex-wrap gap-3">
          <legend>{'Ngày làm việc riêng (bỏ trống thì theo lịch chung)'}</legend>
          {DAYS.map(([n, label]) => (
            <label key={n} className="flex min-h-touch items-center gap-1">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={form.workdays.includes(n)}
                onChange={() => setForm({ ...form, workdays: form.workdays.includes(n) ? form.workdays.filter((d) => d !== n) : [...form.workdays, n] })}
              />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
        <label className="block">{'Hạn (mặc định cuối kỳ)'}
          <input type="date" className={FIELD} value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
        </label>
        <label className="block">{'Ghi chú'}
          <input className={FIELD} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        </label>
        <p className="text-xs text-slate-500 dark:text-slate-400">{'Chỉ nhập nội dung không mật.'}</p>
        <button type="submit" className="min-h-touch w-full rounded-xl bg-brand-700 px-4 font-medium text-white">{'Thêm vào kế hoạch'}</button>
      </form>

      {error ? <p role="alert" className="mt-3 text-rose-700 dark:text-rose-300">{error}</p> : null}
      {message ? <p role="status" className="mt-3">{message}</p> : null}

      {isManager ? (
        <section className="mt-6">
          <h2 className="text-base font-semibold">{'Ngày làm việc'}</h2>
          <div className="mt-2 flex flex-wrap gap-3">
            {[[6, 'Thứ Bảy'], [7, 'Chủ nhật']].map(([n, label]) => (
              <label key={n} className="flex min-h-touch items-center gap-2">
                <input type="checkbox" className="h-5 w-5" checked={(cfg.workdays || []).includes(n)} onChange={() => toggleDay(n)} />
                <span>{`Tính cả ${label}`}</span>
              </label>
            ))}
          </div>
          <label className="mt-2 block">{'Ngày nghỉ (YYYY-MM-DD, mỗi ngày một dòng)'}
            <textarea rows={3} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-900" value={holidayText} onChange={(e) => setHolidayText(e.target.value)} />
          </label>
          <button type="button" onClick={saveSettings} className="mt-2 min-h-touch rounded-xl border border-slate-300 px-3 dark:border-slate-600">{'Lưu ngày làm việc'}</button>
        </section>
      ) : null}

      <ConfirmNotice open={Boolean(waiting)} onCancel={() => setWaiting(null)} onConfirm={() => save(waiting)} />
    </main>
  );
}
