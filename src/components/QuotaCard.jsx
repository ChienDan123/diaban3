Dán thành file mới. Thẻ này chỉ nhận số liệu qua props. `onReport({mode:'add'|'set', qty, note, tags})` trả `{ok, error?}`; khi nối vào trang Hôm nay sẽ ghi vào `progress_logs`.

```jsx
// YÊU CẦU (KPI2): Thẻ "Hôm nay cần X · Đã làm Y · Còn lại Z", +1, ô số, ghi chú, nhãn nhanh KPI2-MARK:54
import { useEffect, useState } from 'react';
import ProgressRing from './ProgressRing.jsx';
import { encourage, achievementBadges } from '../lib/motivation.js';

export default function QuotaCard({
  title,
  unit = '',
  needToday = 0,
  doneToday = 0,
  remaining = 0,
  status = 'on_track',
  nextDayNeed = null,
  weekDone = 0,
  weekTarget = 0,
  tagOptions = [],
  onReport,
  disabled = false,
}) {
  const [qty, setQty] = useState(String(doneToday));
  const [note, setNote] = useState('');
  const [tags, setTags] = useState([]);
  const [custom, setCustom] = useState([]);
  const [newTag, setNewTag] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    setQty(String(doneToday));
  }, [doneToday]);

  const allTags = [...new Set([...tagOptions, ...custom])];
  const leftToday = Math.max(0, needToday - doneToday);
  const message = encourage({ status, needToday, doneToday, nextDayNeed, remaining });
  const badges = achievementBadges({ doneToday, needToday, weekDone, weekTarget });

  async function send(payload) {
    if (!onReport || busy) return;
    setBusy(true);
    setErr('');
    try {
      const r = await onReport({ ...payload, note: note.trim(), tags });
      if (r && r.ok === false) setErr(r.error || 'Không lưu được, vui lòng thử lại.');
      else setNote('');
    } catch {
      setErr('Không lưu được, vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  function saveQty() {
    const n = Number(qty);
    if (qty.trim() === '' || !Number.isInteger(n) || n < 0) {
      setErr('Nhập số nguyên từ 0 trở lên.');
      return;
    }
    send({ mode: 'set', qty: n });
  }

  function toggleTag(t) {
    setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));
  }

  function addCustomTag() {
    const t = newTag.trim().slice(0, 30);
    if (!t) return;
    setCustom((cur) => (cur.includes(t) ? cur : [...cur, t]));
    setTags((cur) => (cur.includes(t) ? cur : [...cur, t]));
    setNewTag('');
  }

  return (
    <section className="kpi-card p-5 mb-4">
      <div className="flex items-center gap-4">
        <ProgressRing value={doneToday} max={needToday} />
        <div className="min-w-0">
          <h2 className="text-xl font-bold">{title}</h2>
          <p className="text-lg">
            Hôm nay cần <strong>{needToday}</strong> · Đã làm <strong>{doneToday}</strong> · Còn lại <strong>{leftToday}</strong>
            {unit ? ` ${unit}` : ''}
          </p>
          <p style={{ color: 'var(--kpi-muted)' }}>Tổng còn lại của chỉ tiêu: {remaining}</p>
        </div>
      </div>

      <p className="mt-3 font-semibold" aria-live="polite">{message}</p>
      {badges.length > 0 && (
        <p className="mt-2 flex gap-2 flex-wrap">
          {badges.map((b) => (
            <span key={b} className="kpi-badge">★ {b}</span>
          ))}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-end gap-2">
        <button type="button" className="kpi-btn" disabled={disabled || busy} onClick={() => send({ mode: 'add', qty: 1 })}>
          +1
        </button>
        <div style={{ width: '7rem' }}>
          <label className="kpi-label" htmlFor="kpi-qty">Số hôm nay</label>
          <input
            id="kpi-qty"
            className="kpi-input"
            inputMode="numeric"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            disabled={disabled || busy}
          />
        </div>
        <button type="button" className="kpi-btn kpi-btn-secondary" disabled={disabled || busy} onClick={saveQty}>
          Lưu số
        </button>
      </div>

      <label className="kpi-label mt-4" htmlFor="kpi-note">Ghi chú</label>
      <input
        id="kpi-note"
        className="kpi-input"
        placeholder="Ví dụ: hôm nay được 1"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        disabled={disabled || busy}
      />

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Nhãn thống kê">
        {allTags.map((t) => (
          <button key={t} type="button" className="kpi-chip" aria-pressed={tags.includes(t)} onClick={() => toggleTag(t)}>
            {t}
          </button>
        ))}
        <input
          className="kpi-input"
          style={{ width: '10rem' }}
          placeholder="Thêm nhãn…"
          aria-label="Thêm nhãn mới"
          value={newTag}
          onChange={(e) => setNewTag(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addCustomTag();
            }
          }}
        />
        <button type="button" className="kpi-btn kpi-btn-secondary" onClick={addCustomTag}>Thêm</button>
      </div>

      {err && <p role="alert" className="kpi-error mt-3">{err}</p>}
    </section>
  );
}
