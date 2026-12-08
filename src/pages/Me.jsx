// YÊU CẦU (KPI): trang Tôi — hồ sơ, đổi sáng/tối, đăng xuất KPI-MARK:38
import { LogOut, Moon, Sun, User as UserIcon } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useTheme } from '../hooks/useTheme.js';

export default function Me() {
  const { profile, signOut, isDemo } = useAuth();
  const { dark, toggle } = useTheme();

  return (
    <div className="max-w-xl">
      <h1 className="text-xl font-semibold mb-4">Tôi</h1>

      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-brand-100 dark:bg-brand-900/40 text-brand-700 dark:text-brand-200 flex items-center justify-center">
            <UserIcon className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-medium truncate">{profile?.full_name || '—'}</div>
            <div className="text-sm text-slate-500 truncate">{profile?.email}</div>
            <div className="text-xs text-slate-400 mt-0.5">
              Vai trò: {profile?.role === 'manager' ? 'Người quản lý' : 'Thành viên'}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        <button
          type="button"
          onClick={toggle}
          className="w-full min-h-touch flex items-center gap-2 px-4 py-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-700"
        >
          {dark ? <Sun className="w-5 h-5" aria-hidden="true" /> : <Moon className="w-5 h-5" aria-hidden="true" />}
          {dark ? 'Chuyển sang sáng' : 'Chuyển sang tối'}
        </button>
        <button
          type="button"
          onClick={signOut}
          className="w-full min-h-touch flex items-center justify-center gap-2 px-4 py-3 bg-bad text-white rounded-lg text-sm font-medium hover:opacity-90"
        >
          <LogOut className="w-5 h-5" aria-hidden="true" />
          Đăng xuất
        </button>
      </div>

      {isDemo && (
        <p className="mt-4 text-xs text-slate-500">
          Đang chạy chế độ dữ liệu mẫu. Dữ liệu không được lưu lại sau khi tải lại trang.
        </p>
      )}
    </div>
  );
}
