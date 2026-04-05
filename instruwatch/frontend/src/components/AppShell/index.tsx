import React from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore, useAlarmsStore } from '../../store';
import { api } from '../../services/api';

const NAV_ITEMS = [
  { path: '/dashboard', label: 'Live dashboard', minRole: 0, icon: '⬡' },
  { path: '/engineer',  label: 'Trends & devices', minRole: 2, icon: '⬢' },
];

const ROLE_LEVEL: Record<string, number> = {
  operator: 1, engineer: 2, manager: 3, integrator: 4,
};

export const AppShell: React.FC = () => {
  const { user, setUser } = useAuthStore();
  const activeCount = useAlarmsStore((s) => s.activeCount);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    navigate('/login');
  };

  const userLevel = ROLE_LEVEL[user?.role ?? 'operator'] ?? 1;

  return (
    <div style={{ display: 'flex', height: '100vh', background: '#f9fafb' }}>

      {/* Sidebar */}
      <aside style={{
        width: 200,
        background: '#fff',
        borderRight: '1px solid #e5e7eb',
        display: 'flex',
        flexDirection: 'column',
        padding: '20px 0',
        flexShrink: 0,
      }}>
        {/* Brand */}
        <div style={{ padding: '0 16px 20px', borderBottom: '1px solid #f3f4f6' }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: '#111827' }}>InstruWatch</div>
          <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>
            {user?.role ?? '—'}
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '12px 8px' }}>
          {NAV_ITEMS.filter((item) => userLevel >= item.minRole).map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              style={({ isActive }) => ({
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '7px 10px',
                borderRadius: 7,
                fontSize: 13,
                fontWeight: isActive ? 500 : 400,
                color: isActive ? '#1d4ed8' : '#374151',
                background: isActive ? '#eff6ff' : 'transparent',
                textDecoration: 'none',
                marginBottom: 2,
              })}
            >
              <span style={{ fontSize: 14 }}>{item.icon}</span>
              {item.label}
              {item.path === '/dashboard' && activeCount > 0 && (
                <span style={{
                  marginLeft: 'auto',
                  background: '#fef2f2',
                  color: '#dc2626',
                  fontSize: 10,
                  fontWeight: 600,
                  borderRadius: 8,
                  padding: '1px 5px',
                }}>
                  {activeCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* User footer */}
        <div style={{ padding: '12px 16px', borderTop: '1px solid #f3f4f6' }}>
          <div style={{ fontSize: 13, fontWeight: 500, color: '#111827', marginBottom: 2 }}>
            {user?.name ?? '—'}
          </div>
          <div style={{ fontSize: 11, color: '#9ca3af', marginBottom: 8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {user?.email}
          </div>
          <button
            onClick={handleLogout}
            style={{
              fontSize: 12,
              color: '#6b7280',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
        <Outlet />
      </main>
    </div>
  );
};
