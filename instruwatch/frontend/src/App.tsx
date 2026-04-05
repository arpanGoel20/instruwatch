import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from './store';
import { api } from './services/api';
import { OperatorView } from './pages/OperatorView';
import { EngineerView } from './pages/EngineerView';
import { LoginPage } from './pages/Login';
import { AppShell } from './components/AppShell';
import type { UserRole } from './types';

// ─── Role-based route guard ───────────────────────────────────────────────

const ROLE_HOME: Record<UserRole, string> = {
  operator: '/dashboard',
  engineer: '/engineer',
  manager: '/dashboard',
  integrator: '/engineer',
};

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore();
  const location = useLocation();
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return <>{children}</>;
}

function RequireRole({ minRole, children }: { minRole: UserRole; children: React.ReactNode }) {
  const { user } = useAuthStore();
  const ROLE_LEVEL: Record<UserRole, number> = { operator: 1, engineer: 2, manager: 3, integrator: 4 };
  if (!user || ROLE_LEVEL[user.role] < ROLE_LEVEL[minRole]) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

// ─── App ──────────────────────────────────────────────────────────────────

function AppRoutes() {
  const { setUser, isAuthenticated } = useAuthStore();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) { setLoading(false); return; }
    api.getMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <SplashScreen />;

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route path="/" element={<RequireAuth><AppShell /></RequireAuth>}>
        <Route index element={<Navigate to="/dashboard" replace />} />

        {/* Operator + above */}
        <Route path="dashboard" element={<OperatorView />} />

        {/* Engineer + above */}
        <Route
          path="engineer"
          element={
            <RequireRole minRole="engineer">
              <EngineerView />
            </RequireRole>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function SplashScreen() {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      height: '100vh', flexDirection: 'column', gap: 12,
    }}>
      <div style={{ fontSize: 22, fontWeight: 600, color: '#111827' }}>InstruWatch</div>
      <div style={{ fontSize: 13, color: '#9ca3af' }}>Loading…</div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
