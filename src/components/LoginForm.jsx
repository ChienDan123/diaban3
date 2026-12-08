// YÊU CẦU (NC): biểu mẫu đăng nhập bằng tên đăng nhập và mật khẩu NC-MARK:23
import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
// YÊU CẦU (KPI2): lựa chọn ghi nhớ đăng nhập KPI2-MARK:36
import { setRemember } from '../lib/sessionStore.js';

const FIELD = 'mt-1 min-h-touch w-full rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900';

export default function LoginForm() {
  const { signInPassword } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // YÊU CẦU (KPI2): nút hiện/ẩn mật khẩu KPI2-MARK:37
  const [show, setShow] = useState(false);
  // YÊU CẦU (KPI2): mặc định ghi nhớ KPI2-MARK:36
  const [remember, setRememberChecked] = useState(true);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      // YÊU CẦU (KPI2): ghi lựa chọn trước khi tạo phiên KPI2-MARK:36
      setRemember(remember);
      await signInPassword(username, password);
    } catch (err) {
      // YÊU CẦU (KPI2): cùng câu báo lỗi chung KPI2-MARK:36
      setError(err.message || 'Tên đăng nhập hoặc mật khẩu không đúng');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-4 space-y-3 text-sm">
      <label className="block">{'Tên đăng nhập'}
        <input className={FIELD} autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
      </label>
      {/* YÊU CẦU (KPI2): nút hiện/ẩn mật khẩu, cao tối thiểu 44px KPI2-MARK:38 */}
      <label className="block">{'Mật khẩu'}
        <span className="relative mt-1 block">
          <input type={show ? 'text' : 'password'} className={`${FIELD} !mt-0 pr-24`} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="button" onClick={() => setShow((v) => !v)} aria-pressed={show} className="absolute inset-y-0 right-1 min-h-touch rounded-lg px-3 text-brand-700 underline dark:text-brand-200">
            {show ? 'Ẩn' : 'Hiện'}
          </button>
        </span>
      </label>
      {/* YÊU CẦU (KPI2): ô ghi nhớ KPI2-MARK:36 */}
      <label className="flex min-h-touch items-center gap-2">
        <input type="checkbox" className="h-5 w-5" checked={remember} onChange={(e) => setRememberChecked(e.target.checked)} />
        <span>{'Ghi nhớ trên máy này'}</span>
      </label>
      {error ? <p role="alert" className="text-rose-700 dark:text-rose-300">{error}</p> : null}
      <button type="submit" disabled={busy} className="min-h-touch w-full rounded-xl bg-brand-700 px-4 font-medium text-white disabled:opacity-60">
        {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
      </button>
    </form>
  );
}
