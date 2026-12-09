Dán thành file mới. Dùng cho màn bắt đổi mật khẩu lần đầu (`forced`) và trang Tôi. `onSubmit(matKhauMoi)` trả `{ok, error?}`.

```jsx
// YÊU CẦU (KPI2): Biểu mẫu đổi mật khẩu có danh sách điều kiện trực tiếp KPI2-MARK:33
import { useState } from 'react';
import { passwordChecks } from '../lib/authUtils.js';

export default function PasswordChangeForm({ username, forced = false, onSubmit, onDone }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const checks = passwordChecks(pw, username);
  const matched = pw.length > 0 && pw === pw2;
  const valid = checks.every((c) => c.ok) && matched;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError('');
    setDone(false);
    let r;
    try {
      r = await onSubmit(pw);
    } catch {
      r = { ok: false };
    }
    setBusy(false);
    if (r && r.ok) {
      setDone(true);
      setPw('');
      setPw2('');
      if (onDone) onDone();
    } else {
      setError((r && r.error) || 'Không đổi được mật khẩu, vui lòng thử lại.');
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="kpi-card p-5">
      <h2 className="text-xl font-bold mb-2">{forced ? 'Bạn cần đổi mật khẩu trước khi sử dụng' : 'Đổi mật khẩu'}</h2>
      <label className="kpi-label" htmlFor="kpi-newpw">Mật khẩu mới</label>
      <div className="flex gap-2 mb-3">
        <input
          id="kpi-newpw"
          className="kpi-input"
          type={show ? 'text' : 'password'}
          autoComplete="new-password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
        />
        <button type="button" className="kpi-btn kpi-btn-secondary" aria-pressed={show} onClick={() => setShow((v) => !v)}>
          {show ? 'Ẩn' : 'Hiện'}
        </button>
      </div>
      <label className="kpi-label" htmlFor="kpi-newpw2">Nhập lại mật khẩu mới</label>
      <input
        id="kpi-newpw2"
        className="kpi-input mb-3"
        type={show ? 'text' : 'password'}
        autoComplete="new-password"
        value={pw2}
        onChange={(e) => setPw2(e.target.value)}
      />
      <ul className="mb-3" aria-label="Điều kiện mật khẩu">
        {checks.map((c) => (
          <li key={c.key}>{c.ok ? '✓' : '○'} {c.label}</li>
        ))}
        <li>{matched ? '✓' : '○'} Hai lần nhập khớp nhau</li>
      </ul>
      {error && <p role="alert" className="kpi-error mb-3">{error}</p>}
      {done && <p role="status" className="mb-3">Đã đổi mật khẩu thành công.</p>}
      <button type="submit" className="kpi-btn" disabled={!valid || busy}>
        {busy ? 'Đang lưu…' : 'Lưu mật khẩu mới'}
      </button>
    </form>
  );
}
