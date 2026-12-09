Dán thành file mới.

```jsx
// YÊU CẦU (KPI2): Vòng tiến độ có hiệu ứng, đổi sang màu nhấn khi đạt chỉ tiêu KPI2-MARK:61
export default function ProgressRing({ value = 0, max = 0, size = 96, stroke = 10, label }) {
  const v = Math.max(0, Number(value) || 0);
  const m = Math.max(0, Number(max) || 0);
  const pct = m > 0 ? Math.min(1, v / m) : v > 0 ? 1 : 0;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const reached = pct >= 1;
  const percent = Math.round(pct * 100);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label ?? `Tiến độ ${percent}%`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--kpi-border)" strokeWidth={stroke} />
      <circle
        className="kpi-ring-fg"
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={reached ? 'var(--kpi-accent)' : 'var(--kpi-primary)'}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text
        x="50%"
        y="50%"
        textAnchor="middle"
        dominantBaseline="central"
        fill="var(--kpi-text)"
        fontSize={size * 0.22}
        fontWeight="700"
      >
        {percent}%
      </text>
    </svg>
  );
}
