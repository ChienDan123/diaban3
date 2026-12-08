// YÊU CẦU (KPI): router HashRouter, bọc AuthProvider, route công khai + khu vực bảo vệ KPI-MARK:35
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import PendingApproval from './pages/PendingApproval.jsx';
import Today from './pages/Today.jsx';
import Tasks from './pages/Tasks.jsx';
import Catalog from './pages/Catalog.jsx';
import Scores from './pages/Scores.jsx';
import Me from './pages/Me.jsx';
import Team from './pages/Team.jsx';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/pending" element={<PendingApproval />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/today" replace />} />
          <Route path="today" element={<Today />} />
          <Route path="tasks" element={<Tasks />} />
          <Route path="catalog" element={<Catalog />} />
          <Route path="scores" element={<Scores />} />
          <Route path="me" element={<Me />} />
          <Route path="team" element={<Team />} />
        </Route>
        <Route path="*" element={<Navigate to="/today" replace />} />
      </Routes>
    </AuthProvider>
  );
}
