// YÊU CẦU (KPI): màn hình chờ được cấp quyền, có nút đăng xuất KPI-MARK:32
import { Clock, LogOut } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';

export default function PendingApproval() {
  const { profile, signOut } = useAuth();
  return (
    <div className="min-h-screen flex items-center justify-center bg-ivory dark:bg-slate-900 px-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-800 rounded-2xl shadow-lg p-8 text-center">
        <Clock className="w-12 h-12 mx-auto text-warn" aria-hidden="true" />
        <h1 className="mt-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
          Chờ được cấp quyền
        </h1>
        <p className="mt-2 text-sm text-slate-500 break-words">
          Tài khoản <strong>{profile?.email || ''}</strong> đã đăng nhập nhưng chưa được mời vào nhóm.
          Vui lòng liên hệ người quản lý để được thêm vào danh sách.
        </p>
        <button
          type="button"
          onClick={signOut}
          className="mt-6 min-h-touch inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-600 px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-700"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          Đăng xuất
        </button>
      </div>
    </div>
  );
}
