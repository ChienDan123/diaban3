// YÊU CẦU (KPI): chặn route khi chưa đăng nhập hoặc chưa được cấp quyền KPI-MARK:39
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';

export default function ProtectedRoute({ children }) {
  const { session, profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500">
        Đang tải…
      </div>
    );
  }
  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (profile && profile.active === false) {
    return <Navigate to="/pending" replace />;
  }
  return children;
}
