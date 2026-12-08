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
import './index.css';

function Gate() {
  const { loading, profile } = useAuth();
  if (loading) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-slate-600">Đang tải…</div>;
  }
  if (!profile) return <DangNhap />;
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
