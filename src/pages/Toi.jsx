// YÊU CẦU (KPI): trang Tôi — hồ sơ, đăng xuất, sáng/tối, sao lưu, thùng rác KPI-MARK:72
import { useEffect, useState } from 'react';
import { Download, LogOut, Moon, Sun, Trash2, RotateCcw } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../hooks/useTheme.js';
import { accountLabel } from '../lib/roles.js';
// YÊU CẦU (KPI2): khối đổi tên và mật khẩu KPI2-MARK:32
import AccountSettings from '../components/AccountSettings.jsx';
import { listTasks, updateTask } from '../lib/data.js';

export default function Toi() {
  const { profile, signOut } = useAuth();
  const { dark, toggle } = useTheme();
  const [trash, setTrash] = useState([]);
  const [msg, setMsg] = useState('');

  const loadTrash = async () => {
    if (!profile) return;
    const all = await listTasks({ assigneeId: profile.id, includeDeleted: true });
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    setTrash(all.filter((t) => t.deleted_at && new Date(t.deleted_at).getTime() >= cutoff));
  };
  useEffect(() => { loadTrash(); /* eslint-disable-next-line */ }, [profile?.id]);

  const backup = async () => {
    const tasks = await listTasks({ assigneeId: profile.id, includeDeleted: true });
    const payload = { exported_at: new Date().toISOString(), profile, tasks };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `sao-luu-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const restore = async (t) => {
    await updateTask(t.id, { deleted_at: null });
    setMsg(`Đã khôi phục: ${t.title}`);
    await loadTrash();
    setTimeout(() => setMsg(''), 2200);
  };

  return (
    <main className="mx-auto w-full max-w-2xl p-4">
      <h1 className="text-xl font-semibold">Tôi</h1>
      <div className="mt-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
        <p className="font-medium">{profile?.full_name || 'Thành viên'}</p>
        <p className="text-sm text-slate-500 dark:text-slate-400">{profile?.email}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">{`Vai trò: ${accountLabel(profile)}`}</p>
      </div>
      {/* YÊU CẦU (KPI2): đổi tên và mật khẩu KPI2-MARK:32 */}
      <AccountSettings />

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={toggle} className="min-h-touch flex items-center gap-2 rounded-xl border border-slate-300 px-3 text-sm dark:border-slate-600">
          {dark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
          {dark ? 'Chế độ sáng' : 'Chế độ tối'}
        </button>
        <button type="button" onClick={backup} className="min-h-touch flex items-center gap-2 rounded-xl border border-slate-300 px-3 text-sm dark:border-slate-600">
          <Download size={16} aria-hidden="true" /> Sao lưu JSON
        </button>
        <button type="button" onClick={signOut} className="min-h-touch flex items-center gap-2 rounded-xl bg-rose-600 px-3 text-sm text-white">
          <LogOut size={16} aria-hidden="true" /> Đăng xuất
        </button>
      </div>

      <h2 className="mt-6 flex items-center gap-2 text-base font-semibold"><Trash2 size={18} aria-hidden="true" /> Thùng rác (30 ngày)</h2>
      <ul className="mt-2 space-y-2">
        {trash.length === 0 && <li className="text-sm text-slate-500">Không có việc nào trong thùng rác.</li>}
        {trash.map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            <div className="min-w-0">
              <p className="truncate font-medium">{t.title}</p>
              <p className="text-xs text-slate-500">Xoá: {String(t.deleted_at).slice(0, 10)}</p>
            </div>
            <button type="button" onClick={() => restore(t)} className="min-h-touch rounded-xl border border-slate-300 px-3 text-xs dark:border-slate-600">
              <RotateCcw size={14} className="inline" aria-hidden="true" /> Khôi phục
            </button>
          </li>
        ))}
      </ul>

      {msg ? (
        <div role="status" className="fixed bottom-24 left-1/2 z-40 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-xs text-white dark:bg-slate-100 dark:text-slate-900">{msg}</div>
      ) : null}
    </main>
  );
}
