// YÊU CẦU (KPI): trang quản lý tài khoản dành cho quản trị viên KPI-MARK:84
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { listProfiles, listInvites, saveAccount, lockAccount } from '../lib/data.js';
import { ACCOUNT_TYPES, mergeAccounts } from '../lib/roles.js';

const FIELD = 'mt-1 min-h-touch w-full rounded-xl border border-slate-300 px-3 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900';
const STATUS = { active: 'Đang hoạt động', waiting: 'Chờ đăng nhập', locked: 'Đã khoá hoặc chưa cấp quyền' };
const BLANK = { email: '', full_name: '', type: 'member' };

export default function TaiKhoan() {
  const { profile, isAdmin } = useAuth();
  const [accounts, setAccounts] = useState([]);
  const [form, setForm] = useState(BLANK);
  const [message, setMessage] = useState('');

  const reload = async () => {
    const [profiles, invites] = await Promise.all([listProfiles(), listInvites()]);
    setAccounts(mergeAccounts(profiles, invites));
  };
  useEffect(() => {
    if (isAdmin) reload().catch((e) => setMessage(e.message));
  }, [isAdmin]);

  const run = async (job, done) => {
    setMessage('');
    try {
      await job();
      await reload();
      setMessage(done);
    } catch (e) {
      setMessage(e.message || 'Không thực hiện được.');
    }
  };

  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      await saveAccount(form, profile.id);
      setForm(BLANK);
    }, 'Đã lưu tài khoản.');
  };

  if (!isAdmin) {
    return <main className="p-4">{'Chỉ quản trị viên xem được trang này.'}</main>;
  }

  const options = ACCOUNT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>);

  return (
    <main className="mx-auto w-full max-w-3xl p-4 text-sm">
      <h1 className="text-xl font-semibold">{'Tài khoản'}</h1>

      <form onSubmit={submit} className="mt-3 space-y-2">
        <label className="block">{'Địa chỉ Gmail'}
          <input type="email" required className={FIELD} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </label>
        <label className="block">{'Họ tên'}
          <input className={FIELD} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
        </label>
        <label className="block">{'Quyền'}
          <select className={FIELD} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>{options}</select>
        </label>
        <button type="submit" className="min-h-touch w-full rounded-xl bg-brand-700 px-4 font-medium text-white">{'Lưu tài khoản'}</button>
      </form>

      {message ? <p role="status" className="mt-3">{message}</p> : null}

      <ul className="mt-4 space-y-2">
        {accounts.map((a) => (
          <li key={a.email} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            <p className="font-medium">{a.full_name || a.email}</p>
            <p className="break-all text-slate-600 dark:text-slate-300">{`${a.email} · ${STATUS[a.status]}`}</p>
            <select
              aria-label={`Quyền của ${a.email}`}
              className={FIELD}
              value={a.type}
              disabled={a.status === 'locked'}
              onChange={(e) => run(() => saveAccount({ email: a.email, full_name: a.full_name, type: e.target.value }, profile.id), 'Đã đổi quyền.')}
            >
              {options}
            </select>
            {a.status === 'locked' ? (
              <button type="button" className="mt-2 min-h-touch rounded-xl border border-slate-300 px-3" onClick={() => run(() => saveAccount(a, profile.id), 'Đã cấp quyền.')}>
                {'Cấp quyền lại'}
              </button>
            ) : a.email !== String(profile.email).toLowerCase() ? (
              <button type="button" className="mt-2 min-h-touch rounded-xl border border-rose-400 px-3" onClick={() => run(() => lockAccount(a.email), 'Đã khoá tài khoản.')}>
                {'Khoá tài khoản'}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </main>
  );
}
