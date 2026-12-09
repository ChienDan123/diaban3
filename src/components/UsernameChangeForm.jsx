Dán thành file mới. `onSubmit(tenMoi)` sẽ gọi Edge Function `change-username` ở bước nối D.

```jsx
// YÊU CẦU (KPI2): Biểu mẫu đổi tên đăng nhập ở trang Tôi KPI2-MARK:34
import { useState } from 'react';
import { validateUsername, normalizeUsername } from '../lib/authUtils.js';

export default function UsernameChangeForm({ currentUsername, onSubmit, onDone }) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const check = validateUsername(value);
  const same = check.value === normalizeUsername(currentUsername);
  const canSave = check.ok && !same && !busy;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!canSave) return;
    setBusy(true);
    setError('');
    setDone(false);
    let r;
    try {
      r = await onSubmit(check.value);
    } catch {
      r = { ok: false };
    }
    setBusy(false);
    if (r && r.ok) {
      setDone(true);
      setValue('');
      if (onDone) onDone(check.value);
    } else {
      setError((r && r.error) || 'Không đổi được tên đăng nhập, có thể tên đã được dùng.');
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="kpi-card p-5">
      <h2 className="text-xl font-bold mb-2">Đổi tên đăng nhập</h2>
      <p className="mb-3">Tên hiện tại: <strong>{currentUsername}</strong></p>
      <label className="kpi-label" htmlFor="kpi-newuser">Tên đăng nhập mới</label>
      <input
        id="kpi-newuser"
        className="kpi-input mb-2"
        autoComplete="off"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <p className="mb-3">3–30 ký tự: chữ thường không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang.</p>
      {value && !check.ok && <p role="alert" className="kpi-error mb-3">{check.error}</p>}
      {error && <p role="alert" className="kpi-error mb-3">{error}</p>}
      {done && <p role="status" className="mb-3">Đã đổi tên đăng nhập thành công.</p>}
      <button type="submit" className="kpi-btn" disabled={!canSave}>
        {busy ? 'Đang lưu…' : 'Lưu tên đăng nhập'}
      </button>
    </form>
  );
}
