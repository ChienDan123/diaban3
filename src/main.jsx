// YÊU CẦU (KPI): điểm vào, router HashRouter, AuthProvider, layout KPI-MARK:33
import React from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import DangNhap from './pages/DangNhap.jsx';
import HomNay from './pages/HomNay.jsx';
import CongViec from './pages/CongViec.jsx';
import ThemNhanh from './pages/ThemNhanh.jsx';
import DanhMuc from './pages/DanhMuc.jsx';
import Nhom from './pages/Nhom.jsx';
import Diem from './pages/Diem.jsx';
import Toi from './pages/Toi.jsx';
// YÊU CẦU (KPI): trang tài khoản KPI-MARK:85
import TaiKhoan from './pages/TaiKhoan.jsx';
// YÊU CẦU (NC): cổng đăng nhập, đổi mật khẩu, quản trị, kế hoạch, thống kê NC-MARK:20
import DoiMatKhau from './pages/DoiMatKhau.jsx';
import QuanTri from './pages/QuanTri.jsx';
import KeHoach from './pages/KeHoach.jsx';
import ThongKe from './pages/ThongKe.jsx';
import { gateState } from './lib/gate.js';
import './index.css';
// YÊU CẦU (KPI2): nạp token giao diện xanh lá sau CSS gốc KPI2-MARK:69
import './styles/theme.css';

function Gate() {
  const { loading, profile } = useAuth();
  if (loading) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-slate-600">Đang tải…</div>;
  }
  // YÊU CẦU (NC): cổng chặn theo trạng thái, đổi mật khẩu bắt buộc trước khi vào NC-MARK:20
  const state = gateState({ loading, profile });
  if (state === 'login') return <DangNhap />;
  if (state === 'change_password') return <DoiMatKhau />;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomNay />} />
        <Route path="cong-viec" element={<CongViec />} />
        <Route path="them" element={<ThemNhanh />} />
        <Route path="danh-muc" element={<DanhMuc />} />
        <Route path="diem" element={<Diem />} />
        <Route path="nhom" element={<Nhom />} />
        <Route path="toi" element={<Toi />} />
        <Route path="tai-khoan" element={<TaiKhoan />} />
        <Route path="quan-tri" element={<QuanTri />} />
        <Route path="ke-hoach" element={<KeHoach />} />
        <Route path="thong-ke" element={<ThongKe />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HashRouter>
      <AuthProvider>
        <Gate />
      </AuthProvider>
    </HashRouter>
  </React.StrictMode>
);
