// YÊU CẦU (KPI): khung ứng dụng, điều hướng dưới cho mobile và thanh bên cho máy tính KPI-MARK:32
// YÊU CẦU (KPI): chuông, phím tắt, nút thêm nổi KPI-MARK:47
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
// YÊU CẦU (KPI2): thêm biểu tượng mặt trời/mặt trăng cho nút sáng/tối KPI2-MARK:64
import { Home, ListChecks, FolderTree, BarChart3, Users, User, Bell, Plus, UserCog, CalendarDays, ClipboardList, Moon, Sun } from 'lucide-react';
import { canSee } from '../lib/roles.js';
import { getTaskAlerts } from '../lib/data.js';
import { useAuth } from '../context/AuthContext.jsx';
// YÊU CẦU (KPI2): dùng hook useTheme có sẵn (lưu localStorage, theo prefers-color-scheme) KPI2-MARK:64
import { useTheme } from '../hooks/useTheme.js';

const items = [
  { to: '/', label: 'Hôm nay', icon: Home, end: true },
  { to: '/cong-viec', label: 'Công việc', icon: ListChecks },
  { to: '/danh-muc', label: 'Danh mục', icon: FolderTree },
  { to: '/diem', label: 'Điểm', icon: BarChart3 },
  { to: '/nhom', label: 'Nhóm', icon: Users, managerOnly: true },
  // YÊU CẦU (NC): kế hoạch, thống kê, quản trị NC-MARK:27
  { to: '/ke-hoach', label: 'Kế hoạch', icon: CalendarDays },
  { to: '/thong-ke', label: 'Thống kê', icon: ClipboardList },
  { to: '/toi', label: 'Tôi', icon: User },
  { to: '/quan-tri', label: 'Quản trị', icon: UserCog, adminOnly: true }
];

export default function Layout() {
  const { profile } = useAuth();
  // YÊU CẦU (KPI2): trạng thái sáng/tối cho nút ở dải tiêu đề KPI2-MARK:64
  const { dark, toggle } = useTheme();
  // YÊU CẦU (KPI): hiện mục theo quyền KPI-MARK:85
  const visible = items.filter((i) => canSee(i, profile));
  // YÊU CẦU (KPI): đếm cảnh báo và phím tắt N, / KPI-MARK:47
  const [alertCount, setAlertCount] = useState(0);
  const nav = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    let alive = true;
    if (profile?.id) {
      getTaskAlerts(profile.id).then((r) => { if (alive) setAlertCount(r.total); }).catch(() => {});
    }
    return () => { alive = false; };
  }, [profile?.id, pathname]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        nav('/them');
      } else if (e.key === '/') {
        e.preventDefault();
        const box = document.querySelector('[data-search-input]');
        if (box) box.focus();
        else nav('/cong-viec');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nav]);
  // YÊU CẦU (KPI2): nền và chữ theo bảng màu xanh lá, chế độ tối #052E16 KPI2-MARK:69
  return (
    <div className="min-h-screen bg-ivory text-ink dark:bg-night dark:text-brand-100">
      <div className="mx-auto flex w-full max-w-6xl">
        <nav aria-label="Điều hướng chính" className="hidden w-56 flex-col gap-1 p-4 md:flex">
          <p className="mb-3 px-2 text-sm font-semibold text-brand-700 dark:text-brand-100">Quản lý đầu việc</p>
          {visible.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex min-h-touch items-center gap-2 rounded-xl px-3 text-sm ${isActive ? 'bg-brand-700 text-white' : 'hover:bg-brand-50 dark:hover:bg-brand-900'}`
              }
            >
              <Icon size={18} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="min-w-0 flex-1 pb-36 md:pb-20">
          {/* YÊU CẦU (KPI): chuông và nút thêm nổi KPI-MARK:47 */}
          {/* YÊU CẦU (KPI2): dải tiêu đề chuyển sắc xanh lá, chuông cảnh báo bên phải KPI2-MARK:69 */}
          <div className="kpi-header-gradient flex items-center px-4">
            <span className="text-sm font-semibold md:hidden">{'Quản lý đầu việc'}</span>
            {/* YÊU CẦU (KPI2): nút sáng/tối ở dải tiêu đề, đẩy sang phải; chuông giữ nguyên vị trí cạnh nút KPI2-MARK:64 */}
            <button type="button" onClick={toggle} aria-pressed={dark} aria-label={dark ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'} className="ml-auto flex min-h-touch min-w-touch items-center justify-center">
                          {dark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
                        </button>
                        <Link to="/" aria-label={`Cảnh báo: ${alertCount} việc`} className="relative flex min-h-touch min-w-touch items-center justify-center">
              <Bell size={20} aria-hidden="true" />
              {alertCount > 0 && (
                <span className="absolute right-0 top-0 rounded-full bg-rose-600 px-1.5 text-xs text-white">{alertCount}</span>
              )}
            </Link>
          </div>
          <Outlet />
          {pathname !== '/them' && (
            <Link to="/them" aria-label="Thêm việc" className="fixed bottom-20 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-brand-700 text-white shadow-lg md:bottom-6">
              <Plus size={24} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      <nav aria-label="Điều hướng dưới" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-white md:hidden dark:border-brand-900 dark:bg-night">
        {visible.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex min-h-touch flex-1 flex-col items-center justify-center gap-1 px-1 text-xs ${isActive ? 'text-brand-700 dark:text-brand-100' : 'text-slate-600 dark:text-slate-300'}`
            }
          >
            <Icon size={20} aria-hidden="true" />
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
