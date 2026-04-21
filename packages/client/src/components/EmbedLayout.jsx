import { Outlet, useSearchParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import useAuthStore from '../store/auth';
import useThemeStore from '../store/theme';
import api from '../api/client';

export default function EmbedLayout() {
  const [searchParams] = useSearchParams();
  const { login, isAuthenticated } = useAuthStore();
  const theme = useThemeStore((s) => s.theme);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    const token = searchParams.get('token');
    if (!token && !isAuthenticated) {
      setError('Missing authentication token');
      setLoading(false);
      return;
    }

    if (token) {
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      api.get('/auth/me')
        .then((res) => {
          login(res.data, token, null);
          setLoading(false);
        })
        .catch(() => {
          setError('Invalid or expired token');
          setLoading(false);
        });
    } else {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (window.parent !== window) {
      const interval = setInterval(() => {
        window.parent.postMessage({ type: 'qahive:height', height: document.body.scrollHeight }, '*');
      }, 500);
      return () => clearInterval(interval);
    }
  }, []);

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--color-bg-base)' }}>
        <div className="spinner" />
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--color-bg-base)', color: 'var(--color-text-primary)' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '2rem', marginBottom: 8 }}>🔒</div>
          <h3>{error}</h3>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>
            Add <code>?token=YOUR_ACCESS_TOKEN</code> to the URL
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: 'var(--color-bg-base)', minHeight: '100vh', width: '100%' }}>
      <style>{`
        .page-content { max-width: 100% !important; padding: 16px 24px !important; }
      `}</style>
      <Outlet />
    </div>
  );
}
