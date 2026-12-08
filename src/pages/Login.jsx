// YÊU CẦU (KPI): màn hình đăng nhập Google, có ghi chú chế độ dữ liệu mẫu KPI-MARK:31
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';

export default function Login() {
  const { session, profile, loading, signInWithGoogle, error, isDemo } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (session && profile && profile.active !== false) navigate('/today', { replace: true });
    else if (session && profile && profile.active === false) navigate('/pending', { replace: true });
  }, [session, profile, loading, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-ivory dark:bg-slate-900 px-4">
      <div className="w-full max-w-sm bg-white dark:bg-slate-800 rounded-2xl shadow-lg p-8">
        <div className="text-center mb-8">
          <div className="mx-auto w-14 h-14 rounded-xl bg-brand-700 flex items-center justify-center text-white text-2xl font-bold mb-4">
            ĐV
          </div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Quản lý đầu việc</h1>
          <p className="text-sm text-slate-500 mt-2">Đăng nhập để tiếp tục</p>
        </div>
        {isDemo && (
          <div className="mb-4 text-sm text-brand-700 dark:text-brand-300 bg-brand-50 dark:bg-brand-900/30 rounded-lg p-3">
            Đang chạy chế độ dữ liệu mẫu (chưa cấu hình Supabase).
          </div>
        )}
        <button
          type="button"
          onClick={signInWithGoogle}
          className="w-full min-h-touch flex items-center justify-center gap-2 rounded-lg bg-brand-700 hover:bg-brand-800 text-white font-medium py-3 px-4 transition-colors"
        >
          <LogIn className="w-5 h-5" aria-hidden="true" />
          Đăng nhập bằng Google
        </button>
        {error && (
          <p className="mt-3 text-sm text-bad" role="alert">{error}</p>
        )}
      </div>
    </div>
  );
}
