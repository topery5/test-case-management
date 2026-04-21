import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Plus, Search, Shield, Users, Activity, Trash2, Edit2, UserCheck } from 'lucide-react';
import { adminApi } from '../../api';
import useAuthStore from '../../store/auth';

const ROLE_COLORS = {
  super_admin: 'var(--color-danger)',
  admin: 'var(--color-primary-light)',
  manager: 'var(--color-success)',
  tester: 'var(--color-warning)',
  viewer: 'var(--color-text-muted)',
};

export default function AdminPage() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('users');
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'tester' });

  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ['admin-users', search],
    queryFn: () => adminApi.listUsers({ search, limit: 50 }),
  });

  const { data: stats } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => adminApi.getStats(),
  });

  const createUserMutation = useMutation({
    mutationFn: adminApi.createUser,
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['admin-users'] }); setShowCreate(false); setForm({ name: '', email: '', password: '', role: 'tester' }); toast.success('User created!'); },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed'),
  });

  const deleteUserMutation = useMutation({
    mutationFn: adminApi.deleteUser,
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['admin-users'] }); toast.success('User deleted'); },
  });

  const users = usersData?.data || [];

  if (user?.role !== 'super_admin' && user?.role !== 'admin') {
    return (
      <div className="page-content">
        <div className="empty-state">
          <div className="empty-icon">🔒</div>
          <h3>Access Denied</h3>
          <p>You don't have permission to access the administration panel.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page-content">
      <div className="page-header">
        <div className="page-title">
          <h1>Administration</h1>
          <p>Manage users, roles, and system settings</p>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="stats-grid" style={{ marginBottom: 'var(--space-5)' }}>
          {[
            { label: 'Total Users', value: stats.users, icon: Users, color: 'var(--color-primary)', accent: 'primary' },
            { label: 'Projects', value: stats.projects, icon: Activity, color: 'var(--color-success)', accent: 'success' },
            { label: 'Test Cases', value: stats.testCases, icon: Shield, color: 'var(--color-warning)', accent: 'warning' },
            { label: 'Executions', value: stats.executions, icon: UserCheck, color: 'var(--color-info)' },
          ].map(({ label, value, icon: Icon, color, accent }) => (
            <div key={label} className={`stat-card ${accent || ''}`}>
              <div className="stat-header">
                <span className="stat-label">{label}</span>
                <div className="stat-icon" style={{ background: `${color}20`, color }}><Icon size={18} /></div>
              </div>
              <div className="stat-value" style={{ color }}>{value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="tabs" style={{ marginBottom: 'var(--space-4)' }}>
        <div className={`tab ${activeTab === 'users' ? 'active' : ''}`} onClick={() => setActiveTab('users')}>Users</div>
        <div className={`tab ${activeTab === 'audit' ? 'active' : ''}`} onClick={() => setActiveTab('audit')}>Audit Log</div>
      </div>

      {activeTab === 'users' && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 'var(--space-4)', borderBottom: '1px solid var(--color-border)' }}>
            <div className="search-bar">
              <Search size={15} />
              <input placeholder="Search users..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <button className="btn btn-primary btn-sm" onClick={() => setShowCreate(true)}>
              <Plus size={14} /> Add User
            </button>
          </div>

          {usersLoading ? (
            <div className="loading-container"><div className="spinner" /></div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Last Login</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                        <div className="user-avatar" style={{ width: 32, height: 32, fontSize: 12 }}>
                          {u.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
                        </div>
                        <span style={{ fontWeight: 500 }}>{u.name}</span>
                        {u.id === user.id && <span className="badge badge-active" style={{ fontSize: '0.65rem' }}>You</span>}
                      </div>
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>{u.email}</td>
                    <td>
                      <span className="badge" style={{ color: ROLE_COLORS[u.role], background: `${ROLE_COLORS[u.role]}15` }}>
                        {u.role?.replace('_', ' ')}
                      </span>
                    </td>
                    <td>
                      <span className={`badge badge-${u.is_active ? 'active' : 'deprecated'}`}>
                        {u.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                      {u.last_login_at ? new Date(u.last_login_at).toLocaleDateString() : 'Never'}
                    </td>
                    <td>
                      <button
                        className="btn btn-ghost btn-icon btn-sm"
                        onClick={() => { if (u.id !== user.id && confirm(`Delete user ${u.name}?`)) deleteUserMutation.mutate(u.id); }}
                        disabled={u.id === user.id}
                        style={{ color: 'var(--color-danger)', opacity: u.id === user.id ? 0.3 : 1 }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {activeTab === 'audit' && <AuditLog />}

      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Create User</h2>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setShowCreate(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Full Name *</label>
                <input className="form-input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} autoFocus />
              </div>
              <div className="form-group">
                <label className="form-label">Email *</label>
                <input className="form-input" type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Temporary Password *</label>
                <input className="form-input" type="password" value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))} />
                <span className="form-hint">Minimum 8 characters</span>
              </div>
              <div className="form-group">
                <label className="form-label">Role *</label>
                <select className="form-select" value={form.role} onChange={e => setForm(p => ({ ...p, role: e.target.value }))}>
                  <option value="viewer">Viewer</option>
                  <option value="tester">Tester</option>
                  <option value="manager">Manager</option>
                  <option value="admin">Admin</option>
                  <option value="super_admin">Super Admin</option>
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={() => createUserMutation.mutate(form)} disabled={!form.name || !form.email || form.password.length < 8}>
                <Plus size={14} /> Create User
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AuditLog() {
  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => adminApi.getAuditLogs({ limit: 50 }),
  });

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
      {isLoading ? (
        <div className="loading-container"><div className="spinner" /></div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>User</th>
              <th>Action</th>
              <th>Entity</th>
            </tr>
          </thead>
          <tbody>
            {data?.data?.map(log => (
              <tr key={log.id}>
                <td style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontFamily: 'var(--font-mono)' }}>
                  {new Date(log.created_at).toLocaleString()}
                </td>
                <td style={{ fontSize: '0.85rem' }}>{log.user_name || 'System'}</td>
                <td>
                  <span className="badge" style={{ background: 'rgba(99,102,241,0.1)', color: 'var(--color-primary-light)', fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>
                    {log.action}
                  </span>
                </td>
                <td style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>{log.entity_type}</td>
              </tr>
            ))}
            {(!data?.data || data.data.length === 0) && (
              <tr><td colSpan={4} style={{ textAlign: 'center', padding: 'var(--space-8)', color: 'var(--color-text-muted)' }}>No audit logs yet</td></tr>
            )}
          </tbody>
        </table>
      )}
    </div>
  );
}
