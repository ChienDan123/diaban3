// YÊU CẦU (KPI): khung Hôm nay — danh sách đầu việc của tôi, nhánh E mở rộng KPI-MARK:39
import { useEffect, useState } from 'react';
import { Calendar } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { DEMO_MODE, demoStore, supabase } from '../lib/supabase.js';

export default function Today() {
  const { profile } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    async function load() {
      if (!profile?.id) { setLoading(false); return; }
      setLoading(true);
      try {
        if (DEMO_MODE) {
          const all = demoStore.getTable('tasks');
          if (!alive) return;
          setTasks(
            all
              .filter((t) => t.assignee_id === profile.id && t.status !== 'cancelled' && !t.deleted_at)
              .slice()
              .sort((a, b) => String(a.due_date || '').localeCompare(String(b.due_date || '')))
          );
        } else {
          const { data } = await supabase
            .from('tasks')
            .select('*')
            .eq('assignee_id', profile.id)
            .is('deleted_at', null)
            .neq('status', 'cancelled')
            .order('due_date', { ascending: true });
          if (!alive) return;
          setTasks(data || []);
        }
      } finally {
        if (alive) setLoading(false);
      }
    }
    load();
    return () => { alive = false; };
  }, [profile]);

  return (
    <div>
      <h1 className="text-xl font-semibold mb-4 flex items-center gap-2">
        <Calendar className="w-5 h-5" aria-hidden="true" /> Hôm nay
      </h1>
      {loading ? (
        <div className="text-slate-500">Đang tải…</div>
      ) : tasks.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-lg p-6 border border-slate-200 dark:border-slate-700 text-slate-500">
          Không có đầu việc.
        </div>
      ) : (
        <ul className="space-y-2">
          {tasks.map((t) => (
            <li
              key={t.id}
              className="bg-white dark:bg-slate-800 rounded-lg p-3 border border-slate-200 dark:border-slate-700"
            >
              <div className="font-medium">{t.title}</div>
              <div className="text-xs text-slate-500 mt-1">
                Hạn: {t.due_date || '—'} · {t.planned_qty} {t.product_label || 'đơn vị'}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
