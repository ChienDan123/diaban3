// YÊU CẦU (KPI): tóm tắt đầu ngày, thông báo, xác nhận nhận việc KPI-MARK:77
import { useEffect, useState } from 'react';
import { summaryText, shouldNotify } from '../lib/notify.js';
import { localDate } from '../lib/taskActions.js';

const KEY = 'kpi_notified_date';

async function show(body) {
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) await registration.showNotification('Quản lý đầu việc', { body });
    else new Notification('Quản lý đầu việc', { body });
  } catch (e) {}
}

export default function DailyBrief({ overdue, dueToday, soon, newTasks, onAck }) {
  const [permission, setPermission] = useState(() => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission));
  const text = summaryText({ overdue, dueToday, soon });
  const total = overdue + dueToday + soon;

  useEffect(() => {
    if (permission !== 'granted') return;
    try {
      const today = localDate();
      if (!shouldNotify(localStorage.getItem(KEY), today, total)) return;
      localStorage.setItem(KEY, today);
    } catch (e) {
      return;
    }
    show(text);
  }, [permission, text, total]);

  return (
    <section className="mt-3 space-y-2">
      <p className="rounded-xl bg-brand-50 p-3 text-sm dark:bg-slate-800">{text}</p>
      {permission === 'default' ? (
        <button type="button" onClick={async () => setPermission(await Notification.requestPermission())} className="min-h-touch rounded-xl border border-slate-300 px-3 text-sm dark:border-slate-600">
          {'Bật thông báo'}
        </button>
      ) : null}
      {newTasks.map((t) => (
        <div key={t.id} className="flex items-center justify-between gap-2 rounded-xl border border-brand-200 p-3 text-sm">
          <span className="min-w-0 truncate">{`Việc mới được giao: ${t.title}`}</span>
          <button type="button" onClick={() => onAck(t)} className="min-h-touch rounded-xl bg-brand-700 px-3 text-white">{'Đã nhận'}</button>
        </div>
      ))}
    </section>
  );
}
