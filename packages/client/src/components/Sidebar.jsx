import { NavLink, useNavigate, useParams, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard, ClipboardList, Play, Settings,
  FolderOpen, Users, ChevronRight, LogOut, Shield, BookOpen, Sun, Moon
} from 'lucide-react';
import useAuthStore from '../store/auth';
import useThemeStore from '../store/theme';
import { projectsApi } from '../api';

const Beaker = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M9 3h6M9 3v10l-3 5h12l-3-5V3"/>
  </svg>
);

export default function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { projectId } = useParams();
  const { user, logout } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();

  const { data: projects } = useQuery({
    queryKey: ['projects'],
    queryFn: projectsApi.list,
  });

  const activeProjectId = projectId || (location.pathname.match(/\/projects\/([^/]+)/))?.[1];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const initials = user?.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'U';

  return (
    <aside className="sidebar">
      {/* Logo */}
      <div className="sidebar-logo">
        <img src="/qahive-logo.png" alt="QaHive" style={{ width: 32, height: 32, borderRadius: 8, objectFit: 'cover' }} />
        <div className="logo-text">Qa<span>Hive</span></div>
      </div>

      {/* Navigation */}
      <nav className="sidebar-nav">
        <div className="sidebar-section-label">Navigation</div>

        <NavLink to="/projects" end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <FolderOpen size={16} />
          Projects
          {projects && <span className="nav-badge">{projects.length}</span>}
        </NavLink>

        {activeProjectId && (
          <>
            <div className="sidebar-section-label" style={{ marginTop: '8px' }}>
              Current Project
            </div>

            <NavLink to={`/projects/${activeProjectId}/dashboard`} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <LayoutDashboard size={16} />
              Dashboard
            </NavLink>

            <NavLink to={`/projects/${activeProjectId}/cases`} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <BookOpen size={16} />
              Test Cases
            </NavLink>

            <NavLink to={`/projects/${activeProjectId}/plans`} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <ClipboardList size={16} />
              Test Plans
            </NavLink>

            <NavLink to={`/projects/${activeProjectId}/executions`} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <Play size={16} />
              Executions
            </NavLink>

            {(user?.role === 'super_admin' || user?.role === 'admin') && (
              <NavLink to={`/projects/${activeProjectId}/settings`} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <Settings size={16} />
                Settings
              </NavLink>
            )}
          </>
        )}

        {(user?.role === 'super_admin' || user?.role === 'admin') && (
          <>
            <div className="sidebar-section-label" style={{ marginTop: '8px' }}>Admin</div>
            <NavLink to="/admin" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <Shield size={16} />
              Administration
            </NavLink>
          </>
        )}
      </nav>

      {/* Footer */}
      <div className="sidebar-footer">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 var(--space-3)', marginBottom: 'var(--space-2)' }}>
          <button
            onClick={toggleTheme}
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
            style={{
              flex: 1, display: 'flex', alignItems: 'center', gap: 8,
              padding: '6px 10px', borderRadius: 'var(--radius-sm)',
              background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border)',
              color: 'var(--color-text-secondary)', cursor: 'pointer', fontSize: '0.75rem',
              transition: 'all 0.15s',
            }}
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          </button>
        </div>
        <div className="user-card" onClick={handleLogout} title="Click to logout">
          <div className="user-avatar">{initials}</div>
          <div className="user-info">
            <div className="user-name">{user?.name}</div>
            <div className="user-role">{user?.role?.replace('_', ' ')}</div>
          </div>
          <LogOut size={14} style={{ color: 'var(--color-text-muted)', flexShrink: 0 }} />
        </div>
      </div>
    </aside>
  );
}
