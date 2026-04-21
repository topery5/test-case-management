import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { LogIn, Eye, EyeOff, Zap } from 'lucide-react';
import useAuthStore from '../../store/auth';
import { authApi } from '../../api';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ email: '', password: '' });

  const loginMutation = useMutation({
    mutationFn: authApi.login,
    onSuccess: (data) => {
      login(data.user, data.accessToken, data.refreshToken);
      toast.success(`Welcome back, ${data.user.name}!`);
      navigate('/projects');
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || 'Login failed');
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    loginMutation.mutate(form);
  };

  const fillDemo = (email) => setForm({ email, password: 'Admin@123' });

  return (
    <div style={{
      minHeight: '100vh', background: 'var(--color-bg-base)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 'var(--space-4)',
      backgroundImage: 'radial-gradient(ellipse at 30% 20%, rgba(99,102,241,0.12) 0%, transparent 60%), radial-gradient(ellipse at 70% 80%, rgba(139,92,246,0.08) 0%, transparent 60%)',
    }}>
      <div style={{ width: '100%', maxWidth: 420 }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 'var(--space-8)' }}>
          <img src="/qahive-logo.png" alt="QaHive" style={{
            width: 56, height: 56, borderRadius: 'var(--radius-lg)',
            margin: '0 auto var(--space-4)', display: 'block',
            boxShadow: '0 0 32px rgba(99,102,241,0.4)',
          }} />
          <h1 style={{ fontSize: '1.75rem', marginBottom: 8 }}>QaHive</h1>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>
            Enterprise Test Case Management
          </p>
        </div>

        {/* Form Card */}
        <div className="card" style={{ padding: 'var(--space-6)' }}>
          <h2 style={{ fontSize: '1.1rem', marginBottom: 'var(--space-5)' }}>Sign in to your account</h2>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input
                className="form-input"
                type="email"
                placeholder="you@company.com"
                value={form.email}
                onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                required
                autoFocus
              />
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  className="form-input"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={form.password}
                  onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                  required
                  style={{ paddingRight: 44 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(p => !p)}
                  style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', display: 'flex' }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary w-full"
              disabled={loginMutation.isPending}
              style={{ marginTop: 4, justifyContent: 'center' }}
            >
              {loginMutation.isPending ? (
                <>
                  <div className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
                  Signing in...
                </>
              ) : (
                <><LogIn size={16} /> Sign In</>
              )}
            </button>
          </form>
        </div>

        {/* Demo accounts */}
        <div style={{ marginTop: 'var(--space-4)' }}>
          <p style={{ textAlign: 'center', fontSize: '0.75rem', color: 'var(--color-text-muted)', marginBottom: 'var(--space-3)' }}>
            <Zap size={12} style={{ display: 'inline', marginRight: 4 }} />
            Demo accounts (password: Admin@123)
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-2)' }}>
            {[
              { email: 'admin@tcm.dev', label: 'Super Admin', color: '#6366f1' },
              { email: 'manager@tcm.dev', label: 'Manager', color: '#22c55e' },
              { email: 'tester@tcm.dev', label: 'Tester', color: '#f59e0b' },
              { email: 'viewer@tcm.dev', label: 'Viewer', color: '#8b8fa8' },
            ].map(({ email, label, color }) => (
              <button
                key={email}
                className="btn btn-secondary btn-sm"
                onClick={() => fillDemo(email)}
                style={{ justifyContent: 'flex-start', gap: 8 }}
              >
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: color, flexShrink: 0 }} />
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
