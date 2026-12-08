// YÊU CẦU (KPI2): đổi tên đăng nhập và mật khẩu ở trang Tôi KPI2-MARK:32
import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { changeUsername } from '../lib/ncdata.js';
import { usernameProblem, passwordProblem } from '../lib/gate.js';

const FIELD = 'mt-1 min-h-touch w-full rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900';
const BTN = 'min-h-touch rounded-xl border border-slate-300 px-3 dark:border-slate-600';

export default function AccountSettings() {
  const { profile, changePassword } = useAuth();
  const [username, setUsername] = useState(profile?.username || '');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (job) => {
    setMessage('');
    setBusy(true);
    try {
      await job();
    } catch (e) {
      setMessage(e.message || 'Không thực hiện được.');
    } finally {
      setBusy(false);
    }
  };

  const saveName = (e) => {
    e.preventDefault();
    const name = username.trim().toLowerCase();
    const problem = usernameProblem(name);
    if (problem) return setMessage(problem);
    run(async () => {
      await changeUsername(name);
      window.location.reload();
    });
  };

  const savePassword = (e) => {
    e.preventDefault();
    const problem = passwordProblem(password, profile?.username);
    if (problem) return setMessage(problem);
    if (password !== again) return setMessage('Hai lần nhập mật khẩu chưa khớp.');
    run(async () => {
      await changePassword(password);
      setPassword('');
      setAgain('');
      setMessage('Đã đổi mật khẩu.');
    });
  };

  return (
    <section className="mt-4 space-y-3 text-sm">
      <form onSubmit={saveName} className="space-y-2">
        <label className="block">{'Tên đăng nhập'}
          <input className={FIELD} autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
        </label>
        <button type="submit" disabled={busy} className={BTN}>{'Đổi tên đăng nhập'}</button>
      </form>
      <form onSubmit={savePassword} className="space-y-2">
        <label className="block">{'Mật khẩu mới'}
          <input type="password" className={FIELD} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <label className="block">{'Nhập lại mật khẩu mới'}
          <input type="password" className={FIELD} autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
        </label>
        <button type="submit" disabled={busy} className={BTN}>{'Đổi mật khẩu'}</button>
      </form>
      {message ? <p role="status">{message}</p> : null}
    </section>
  );
}
