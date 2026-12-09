//Dán thành file mới.

```jsx
// YÊU CẦU (KPI2): Dải tiêu đề chuyển sắc xanh lá kèm lời chào theo giờ KPI2-MARK:62
import { greetingLine } from '../lib/motivation.js';

export default function GreetingBanner({ name, todayCount = 0, hour }) {
  const h = hour ?? new Date().getHours();
  return (
    <header className="kpi-banner rounded-xl p-5 md:p-6 mb-4">
      <h1 className="text-2xl md:text-3xl font-bold">{greetingLine({ name, hour: h, taskCount: todayCount })}</h1>
    </header>
  );
}
