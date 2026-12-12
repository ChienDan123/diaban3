// YÊU CẦU (KPI): màn hình đăng nhập Google và thông báo chờ cấp quyền KPI-MARK:31
import { LogIn, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
// YÊU CẦU (NC): biểu mẫu tên đăng nhập; nút Google giữ mã nhưng ẩn mặc định NC-MARK:23
import LoginForm from '../components/LoginForm.jsx';

const GOOGLE_ON = import.meta.env.VITE_ENABLE_GOOGLE === 'true';

export default function DangNhap() {
  // YÊU CẦU (KPI): người đang chờ cấp quyền đổi được tài khoản KPI-MARK:36
  const { signInGoogle, signInPassword, signOut, pending } = useAuth();
    // YÊU CẦU (KPI2): nối biểu mẫu với đăng nhập thật; lỗi mạng không tính vào 5 lần sai. KPI2-MARK:35
    const onSubmit = async ({ username, password }) => {
      try {
        await signInPassword(username, password);
        return { ok: true };
      } catch (e) {
        const text = String((e && e.message) || '');
        if (/^Tên đăng nhập hoặc mật khẩu không đúng/.test(text) || /tạm khóa/.test(text)) return { ok: false };
        return { ok: false, network: true };
      }
    };
  return (
    <main className="flex min-h-screen items-center justify-center bg-ivory px-4 dark:bg-slate-900">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-lg dark:bg-slate-800">
        <h1 className="text-lg font-semibold text-brand-700 dark:text-brand-100">Quản lý đầu việc</h1>
        {/* YÊU CẦU (NC): đăng nhập bằng tên đăng nhập NC-MARK:23 */}
        <LoginForm onSubmit={onSubmit} />
        {pending ? (
          <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
            <ShieldAlert size={18} aria-hidden="true" />
            <span>Email của bạn chưa được cấp quyền. Vui lòng liên hệ người quản lý nhóm.</span>
          </div>
        ) : null}
        {/* YÊU CẦU (KPI): đăng xuất khi đang chờ KPI-MARK:36 */}
        {pending ? (
          <button type="button" onClick={signOut} className="mt-3 min-h-touch w-full rounded-xl border border-slate-300 px-4 text-sm dark:border-slate-600">
            {'Đăng xuất'}
          </button>
        ) : null}
        {/* YÊU CẦU (NC): nút Google giữ mã, chỉ hiện khi VITE_ENABLE_GOOGLE=true NC-MARK:23 */}
        {GOOGLE_ON ? (
          <button
            type="button"
            onClick={signInGoogle}
            className="mt-5 flex min-h-touch w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-medium text-white"
          >
            <LogIn size={18} aria-hidden="true" /> {'Đăng nhập bằng Google'}
          </button>
        ) : null}
      </div>
    </main>
  );
}
