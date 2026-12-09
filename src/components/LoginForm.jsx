Dán thành file mới. `onSubmit({username, password})` phải trả `{ok:true}`, `{ok:false}` hoặc `{ok:false, network:true}`. Lỗi mạng không bị tính vào 5 lần sai. Khi nối ở bước D sẽ truyền hàm đăng nhập thật.

```jsx
// YÊU CẦU (KPI2): Biểu mẫu đăng nhập, ẩn/hiện mật khẩu, ghi nhớ, khóa 5 phút sau 5 lần sai KPI2-MARK:32
import { useEffect, useState } from 'react';
import {
  AUTH_MESSAGES, validateUsername, registerFailure, resetGuard, getLockRemainingMs,
  loadGuard, saveGuard, loadRemembered, saveRemembered, clearRemembered, safeLocalStorage,
} from '../lib/authUtils.js';

function formatRemain(ms) {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export default function LoginForm({ onSubmit, googleEnabled = false, onGoogle, title = 'Quản lý đầu việc', storage }) {
  const store = storage === undefined ? safeLocalStorage() : storage;
  const [username, setUsername] = useState(() => loadRemembered(store));
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(() => !!loadRemembered(store));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [guard, setGuard] = useState(() => loadGuard(store));
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const remainMs = getLockRemainingMs(guard, now);
  const locked = remainMs > 0;

  function fail() {
    const t = Date.now();
    const g = registerFailure(guard, t);
    setGuard(g);
    saveGuard(store, g);
    setError(getLockRemainingMs(g, t) > 0 ? 'Đã nhập sai 5 lần. Vui lòng thử lại sau 5 phút.' : AUTH_MESSAGES.badLogin);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (busy || locked) return;
    setError('');
    if (!username.trim() || !password) {
      setError('Vui lòng nhập đủ tên đăng nhập và mật khẩu');
      return;
    }
    const check = validateUsername(username);
    if (!check.ok) {
      fail();
      return;
    }
    setBusy(true);
    let result;
    try {
      result = await onSubmit({ username: check.value, password });
    } catch {
      result = { ok: false, network: true };
    }
    setBusy(false);
    if (result && result.ok) {
      const g = resetGuard();
      setGuard(g);
      saveGuard(store, g);
      if (remember) saveRemembered(store, check.value);
      else clearRemembered(store);
      return;
    }
    if (result && result.network) {
      setError('Không kết nối được máy chủ, vui lòng thử lại.');
      return;
    }
    fail();
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--kpi-bg)' }}>
      <div className="kpi-card w-full max-w-md p-6 md:p-8">
        <div className="kpi-banner rounded-lg p-4 mb-6">
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="mt-1">Đăng nhập để tiếp tục</p>
        </div>
        <form onSubmit={handleSubmit} noValidate>
          <label className="kpi-label" htmlFor="kpi-username">Tên đăng nhập</label>
          <input
            id="kpi-username"
            className="kpi-input mb-4"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={busy}
          />
          <label className="kpi-label" htmlFor="kpi-password">Mật khẩu</label>
          <div className="flex gap-2 mb-4">
            <input
              id="kpi-password"
              className="kpi-input"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={busy}
            />
            <button
              type="button"
              className="kpi-btn kpi-btn-secondary"
              aria-pressed={show}
              onClick={() => setShow((v) => !v)}
            >
              {show ? 'Ẩn' : 'Hiện'}
            </button>
          </div>
          <label className="flex items-center gap-2 mb-4 cursor-pointer">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            <span>Ghi nhớ trên máy này</span>
          </label>
          {locked && (
            <p role="alert" className="kpi-error mb-3">
              Tài khoản tạm khóa, thử lại sau {formatRemain(remainMs)}.
            </p>
          )}
          {!locked && error && (
            <p role="alert" className="kpi-error mb-3">{error}</p>
          )}
          <button type="submit" className="kpi-btn w-full" disabled={busy || locked}>
            {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
          </button>
        </form>
        {googleEnabled && typeof onGoogle === 'function' && (
          <button type="button" className="kpi-btn kpi-btn-secondary w-full mt-3" onClick={onGoogle}>
            Đăng nhập bằng Google
          </button>
        )}
      </div>
    </div>
  );
}
