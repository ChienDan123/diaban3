// YÊU CẦU (NC): bắt buộc đổi mật khẩu ở lần đăng nhập đầu hoặc sau khi được đặt lại NC-MARK:22
import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { passwordProblem } from '../lib/gate.js';

const FIELD = 'mt-1 min-h-touch w-full rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900';

export default function DoiMatKhau() {
  const { profile, changePassword, signOut } = useAuth();
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const problem = passwordProblem(password, profile && profile.username);
    if (problem) return setError(problem);
    if (password !== again) return setError('Hai lần nhập mật khẩu chưa khớp.');
    setBusy(true);
    try {
      await changePassword(password);
    } catch (err) {
      setError(err.message || 'Không đổi được mật khẩu.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-ivory px-4 dark:bg-slate-900">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-lg dark:bg-slate-800">
        <h1 className="flex items-center gap-2 text-lg font-semibold text-brand-700 dark:text-brand-100">
          <KeyRound size={20} aria-hidden="true" /> {'Đổi mật khẩu'}
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          {'Cần đặt mật khẩu mới trước khi vào ứng dụng. Tối thiểu 8 ký tự, có chữ hoa, chữ thường, số và ký tự đặc biệt.'}
        </p>
        <form onSubmit={submit} className="mt-4 space-y-3 text-sm">
          <label className="block">{'Mật khẩu mới'}
            <input type="password" className={FIELD} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <label className="block">{'Nhập lại mật khẩu mới'}
            <input type="password" className={FIELD} autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
          </label>
          {error ? <p role="alert" className="text-rose-700 dark:text-rose-300">{error}</p> : null}
          <button type="submit" disabled={busy} className="min-h-touch w-full rounded-xl bg-brand-700 px-4 font-medium text-white disabled:opacity-60">{'Lưu mật khẩu'}</button>
        </form>
        <button type="button" onClick={signOut} className="mt-3 min-h-touch w-full rounded-xl border border-slate-300 px-4 text-sm dark:border-slate-600">{'Đăng xuất'}</button>
      </div>
    </main>
  );
}
