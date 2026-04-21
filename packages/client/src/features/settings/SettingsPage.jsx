import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Link2, Link2Off, RefreshCw, CheckCircle2, XCircle, Settings, Users, Key, BookOpen } from 'lucide-react';
import { jiraApi, projectsApi } from '../../api';
import useAuthStore from '../../store/auth';

function JiraSection({ projectId }) {
  const queryClient = useQueryClient();
  const [connecting, setConnecting] = useState(false);
  const [form, setForm] = useState({ jiraBaseUrl: '', userEmail: '', apiToken: '', jiraProjectKey: '' });
  const [syncing, setSyncing] = useState(false);

  const { data: project } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectsApi.get(projectId),
  });

  const connectMutation = useMutation({
    mutationFn: (data) => jiraApi.connect({ projectId, ...data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      setConnecting(false);
      setForm({ jiraBaseUrl: '', userEmail: '', apiToken: '', jiraProjectKey: '' });
      toast.success('Jira connected successfully!');
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed to connect'),
  });

  const disconnectMutation = useMutation({
    mutationFn: () => jiraApi.disconnect(projectId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      toast.success('Jira disconnected');
    },
  });

  const handleSync = async () => {
    setSyncing(true);
    try {
      const result = await jiraApi.syncProject(projectId);
      toast.success(`Synced ${result.synced} of ${result.total} issues`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  const isConnected = !!project?.jira_project_key;

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">🔗 Jira Integration</span>
        {isConnected && (
          <span className="badge badge-active"><CheckCircle2 size={11} /> Connected</span>
        )}
      </div>

      {isConnected ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div style={{ padding: 'var(--space-3)', background: 'var(--color-success-bg)', borderRadius: 'var(--radius-md)', borderLeft: '3px solid var(--color-success)' }}>
            <p style={{ fontSize: '0.875rem', color: 'var(--color-success)' }}>
              Connected to Jira project: <strong>{project.jira_project_key}</strong>
            </p>
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            <button className="btn btn-secondary btn-sm" onClick={handleSync} disabled={syncing}>
              <RefreshCw size={14} className={syncing ? 'spin' : ''} />
              {syncing ? 'Syncing...' : 'Sync Issues'}
            </button>
            <button className="btn btn-danger btn-sm" onClick={() => { if (confirm('Disconnect Jira?')) disconnectMutation.mutate(); }}>
              <Link2Off size={14} /> Disconnect
            </button>
          </div>
        </div>
      ) : connecting ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div className="alert alert-warning">
            <strong>Security:</strong> Your API token is transmitted securely and stored encrypted.
          </div>
          <div className="form-group">
            <label className="form-label">Jira Base URL *</label>
            <input className="form-input" value={form.jiraBaseUrl} onChange={e => setForm(p => ({ ...p, jiraBaseUrl: e.target.value }))} placeholder="https://your-domain.atlassian.net" />
          </div>
          <div className="form-group">
            <label className="form-label">Email Address *</label>
            <input className="form-input" type="email" value={form.userEmail} onChange={e => setForm(p => ({ ...p, userEmail: e.target.value }))} placeholder="you@company.com" />
          </div>
          <div className="form-group">
            <label className="form-label">API Token *</label>
            <input className="form-input" type="password" value={form.apiToken} onChange={e => setForm(p => ({ ...p, apiToken: e.target.value }))} placeholder="Your Jira API token" />
            <span className="form-hint">
              Generate at <a href="https://id.atlassian.com/manage-profile/security/api-tokens" target="_blank" rel="noreferrer">id.atlassian.com</a>
            </span>
          </div>
          <div className="form-group">
            <label className="form-label">Jira Project Key</label>
            <input className="form-input" value={form.jiraProjectKey} onChange={e => setForm(p => ({ ...p, jiraProjectKey: e.target.value.toUpperCase() }))} placeholder="PROJ" style={{ fontFamily: 'var(--font-mono)' }} />
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            <button className="btn btn-secondary" onClick={() => setConnecting(false)}>Cancel</button>
            <button
              className="btn btn-primary"
              onClick={() => connectMutation.mutate(form)}
              disabled={!form.jiraBaseUrl || !form.userEmail || !form.apiToken || connectMutation.isPending}
            >
              {connectMutation.isPending ? 'Connecting...' : <><Link2 size={14} /> Connect Jira</>}
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', alignItems: 'flex-start' }}>
          <p style={{ fontSize: '0.875rem' }}>
            Connect to Jira to enable bug linking, issue syncing, and bidirectional traceability between your test cases and Jira tickets.
          </p>
          <div style={{ display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap', width: '100%' }}>
            {['Link defects to test runs', 'Search & create Jira issues', 'Auto-sync bug status', 'Bidirectional traceability'].map(f => (
              <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                <CheckCircle2 size={13} style={{ color: 'var(--color-success)' }} /> {f}
              </div>
            ))}
          </div>
          <button className="btn btn-primary" onClick={() => setConnecting(true)}>
            <Link2 size={14} /> Connect to Jira
          </button>
        </div>
      )}
    </div>
  );
}

export default function SettingsPage() {
  const { projectId } = useParams();
  const { user } = useAuthStore();

  const { data: project } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectsApi.get(projectId),
  });

  if (user?.role !== 'super_admin' && user?.role !== 'admin') {
    return (
      <div className="page-content">
        <div className="card" style={{ maxWidth: 480, margin: '4rem auto', textAlign: 'center', padding: 'var(--space-6)' }}>
          <h2>Access Denied</h2>
          <p style={{ color: 'var(--color-text-muted)', marginTop: 'var(--space-2)' }}>Only Super Admin can access project settings and integrations.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page-content">
      <div className="page-header">
        <div className="page-title">
          <h1>Project Settings</h1>
          <p>Configure integrations and preferences for this project</p>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', maxWidth: 700 }}>
        {/* Project Info */}
        <div className="card">
          <div className="card-header">
            <span className="card-title"><Settings size={14} style={{ display: 'inline' }} /> Project Info</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <div className="form-group">
              <label className="form-label">Name</label>
              <input className="form-input" defaultValue={project?.name} readOnly style={{ opacity: 0.7 }} />
            </div>
            <div className="form-group">
              <label className="form-label">Slug</label>
              <input className="form-input" defaultValue={project?.slug} readOnly style={{ opacity: 0.7, fontFamily: 'var(--font-mono)' }} />
            </div>
          </div>
        </div>

        {/* Jira Integration */}
        <JiraSection projectId={projectId} />

        {/* API Access Card */}
        <div className="card">
          <div className="card-header">
            <span className="card-title"><Key size={14} style={{ display: 'inline' }} /> REST API</span>
          </div>
          <p style={{ fontSize: '0.875rem', marginBottom: 'var(--space-4)' }}>
            Access this project programmatically using the REST API with your personal API token.
          </p>
          <div style={{ padding: 'var(--space-3)', background: 'var(--color-bg-elevated)', borderRadius: 'var(--radius-md)', fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
            <div>GET /api/projects/{projectId}/cases</div>
            <div>Authorization: Bearer &lt;your-api-token&gt;</div>
          </div>
          <button className="btn btn-secondary btn-sm" style={{ marginTop: 'var(--space-3)' }}>
            <Key size={13} /> Manage API Tokens
          </button>
        </div>
      </div>
    </div>
  );
}
