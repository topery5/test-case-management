import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Play, Plus, Trash2, CheckCircle2, XCircle, Minus, Clock, Eye, Upload, Loader2 } from 'lucide-react';
import { executionsApi, plansApi, testCasesApi, jiraApi } from '../../api';
import { format } from 'date-fns';
import useAuthStore from '../../store/auth';
import useBasePath from '../../hooks/useBasePath';

const STATUS_CONFIG = {
  pending: { label: 'Pending', color: 'var(--color-info)' },
  in_progress: { label: 'In Progress', color: 'var(--color-in-progress)' },
  completed: { label: 'Completed', color: 'var(--color-success)' },
  aborted: { label: 'Aborted', color: 'var(--color-danger)' },
};

function ExecutionCard({ exec, projectId, onDelete, isDeleting, onSyncJira, isSyncingJira, buildPath }) {
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const total = parseInt(exec.total_cases) || 0;
  const passed = parseInt(exec.passed) || 0;
  const failed = parseInt(exec.failed) || 0;
  const passRate = total > 0 ? Math.round(passed / total * 100) : 0;

  const handleDeleteClick = (e) => {
    e.stopPropagation();
    setConfirmDelete(true);
  };

  const handleConfirm = (e) => {
    e.stopPropagation();
    onDelete(exec.id);
    setConfirmDelete(false);
  };

  const handleCancel = (e) => {
    e.stopPropagation();
    setConfirmDelete(false);
  };

  return (
    <div className="card" style={{ cursor: confirmDelete ? 'default' : 'pointer', position: 'relative' }} onClick={() => !confirmDelete && navigate(buildPath(projectId, `/executions/${exec.id}/run`))}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 'var(--space-3)' }}>
        <div style={{ flex: 1, minWidth: 0, paddingRight: 'var(--space-2)' }}>
          <h3 style={{ fontSize: '1rem', marginBottom: 4 }}>{exec.name}</h3>
          {exec.build_version && <span className="badge" style={{ background: 'rgba(99,102,241,0.1)', color: 'var(--color-primary-light)', fontSize: '0.7rem' }}>{exec.build_version}</span>}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexShrink: 0 }}>
          <span className={`badge badge-${exec.status}`}>{exec.status}</span>
          {exec.jira_issue_key && (
            <span style={{ fontSize: '0.65rem', color: '#0052CC', fontWeight: 600 }}>🔗 {exec.jira_issue_key}</span>
          )}
          {!confirmDelete && (
            <div style={{ display: 'flex', gap: 2 }}>
              <button
                onClick={(e) => { e.stopPropagation(); onSyncJira(exec.id); }}
                disabled={isSyncingJira}
                title={exec.jira_issue_key ? `Synced: ${exec.jira_issue_key} — Click to update` : 'Push to Jira'}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: exec.jira_issue_key ? '#0052CC' : 'var(--color-text-muted)', display: 'flex', alignItems: 'center',
                  padding: 4, borderRadius: 'var(--radius-sm)', transition: 'all 0.15s',
                }}
              >
                {isSyncingJira ? <Loader2 size={14} className="spin" /> : <Upload size={14} />}
              </button>
              <button
                onClick={handleDeleteClick}
                disabled={isDeleting}
                title="Delete execution"
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center',
                  padding: 4, borderRadius: 'var(--radius-sm)', transition: 'all 0.15s',
                }}
                onMouseEnter={e => { e.currentTarget.style.color = 'var(--color-danger)'; e.currentTarget.style.background = 'var(--color-danger-bg)'; }}
                onMouseLeave={e => { e.currentTarget.style.color = 'var(--color-text-muted)'; e.currentTarget.style.background = 'none'; }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Inline Delete Confirmation */}
      {confirmDelete && (
        <div
          onClick={e => e.stopPropagation()}
          style={{
            position: 'absolute', inset: 0, background: 'rgba(15,15,25,0.88)',
            borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', gap: 'var(--space-3)',
            zIndex: 10, backdropFilter: 'blur(4px)',
          }}
        >
          <Trash2 size={28} style={{ color: 'var(--color-danger)' }} />
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>Delete this execution?</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>This cannot be undone.</div>
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            <button className="btn btn-secondary btn-sm" onClick={handleCancel}>Cancel</button>
            <button className="btn btn-danger btn-sm" onClick={handleConfirm} disabled={isDeleting}>
              {isDeleting ? 'Deleting...' : 'Yes, Delete'}
            </button>
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 'var(--space-2)', marginBottom: 'var(--space-3)' }}>
        {[
          { label: 'Total', value: total, color: 'var(--color-text-secondary)' },
          { label: 'Passed', value: passed, color: 'var(--color-success)' },
          { label: 'Failed', value: failed, color: 'var(--color-danger)' },
          { label: 'Pass Rate', value: `${passRate}%`, color: passRate >= 80 ? 'var(--color-success)' : passRate >= 50 ? 'var(--color-warning)' : 'var(--color-danger)' },
        ].map(({ label, value, color }) => (
          <div key={label} style={{ textAlign: 'center', padding: 'var(--space-2)', background: 'var(--color-bg-elevated)', borderRadius: 'var(--radius-sm)' }}>
            <div style={{ fontSize: '1.1rem', fontWeight: 700, color }}>{value}</div>
            <div style={{ fontSize: '0.65rem', color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}</div>
          </div>
        ))}
      </div>

      <div className="progress-bar" style={{ marginBottom: 'var(--space-3)' }}>
        <div className="progress-bar-fill passed" style={{ width: `${passRate}%` }} />
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
        <span>by {exec.created_by_name}</span>
        <span>{exec.created_at ? format(new Date(exec.created_at), 'MMM d, yyyy HH:mm') : ''}</span>
      </div>
    </div>
  );
}

export default function ExecutionsPage() {
  const { projectId } = useParams();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const canEdit = user?.role !== 'viewer';
  const { buildPath } = useBasePath();
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', build_version: '', description: '', plan_id: '', run_all_cases: false, platforms: [], environment: { name: 'Staging', browser: 'Chrome', os: 'macOS' } });
  const navigate = useNavigate();

  const { data: plans } = useQuery({
    queryKey: ['plans', projectId],
    queryFn: () => plansApi.list(projectId),
  });

  const { data: allCases } = useQuery({
    queryKey: ['test-cases', projectId, 'all'],
    queryFn: () => testCasesApi.list(projectId, { limit: 5000 }),
  });

  const { data: executions, isLoading } = useQuery({
    queryKey: ['executions', projectId],
    queryFn: () => executionsApi.list(projectId),
  });

  const deleteMutation = useMutation({
    mutationFn: (execId) => executionsApi.delete(projectId, execId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['executions', projectId] });
      toast.success('Execution deleted');
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed to delete'),
  });

  const syncJiraMutation = useMutation({
    mutationFn: (execId) => jiraApi.syncExecution(projectId, execId),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['executions', projectId] });
      toast.success(`Execution ${data.action} in Jira: ${data.key}`);
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed to sync to Jira'),
  });

  const createMutation = useMutation({
    mutationFn: (d) => {
      const payload = { ...d };
      if (!payload.plan_id) delete payload.plan_id;
      if (d.run_all_cases && allCases?.data) {
        payload.caseIds = allCases.data.map(tc => tc.id);
      }
      return executionsApi.create(projectId, payload);
    },
    onSuccess: (exec) => {
      queryClient.invalidateQueries({ queryKey: ['executions', projectId] });
      setShowCreate(false);
      toast.success('Execution created!');
      navigate(buildPath(projectId, `/executions/${exec.id}/run`));
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed'),
  });

  if (isLoading) return <div className="loading-container"><div className="spinner" /></div>;

  return (
    <div className="page-content">
      <div className="page-header">
        <div className="page-title">
          <h1>Test Executions</h1>
          <p>Manage and track your test runs</p>
        </div>
        {canEdit && (
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            <Plus size={16} /> New Execution
          </button>
        )}
      </div>

      {executions?.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">▶️</div>
          <h3>No executions yet</h3>
          <p>{canEdit ? 'Create a test execution to start running test cases and tracking results.' : 'No test executions have been created yet.'}</p>
          {canEdit && <button className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus size={16} /> Create Execution</button>}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 'var(--space-4)' }}>
          {executions.map(exec => (
            <ExecutionCard 
              key={exec.id} 
              exec={exec} 
              projectId={projectId} 
              onDelete={(id) => deleteMutation.mutate(id)}
              isDeleting={deleteMutation.isPending}
              onSyncJira={(id) => syncJiraMutation.mutate(id)}
              isSyncingJira={syncJiraMutation.isPending}
              buildPath={buildPath}
            />
          ))}
        </div>
      )}

      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>New Test Execution</h2>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setShowCreate(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Name *</label>
                <input className="form-input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Sprint 12 Regression" autoFocus />
              </div>
              <div className="form-group">
                <label className="form-label">Build / Version</label>
                <input className="form-input" value={form.build_version} onChange={e => setForm(p => ({ ...p, build_version: e.target.value }))} placeholder="v2.1.0" />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea className="form-textarea" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} rows={2} />
              </div>

              <div className="form-group" style={{ background: 'var(--color-bg-elevated)', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)' }}>
                <label className="form-label" style={{ marginBottom: 'var(--space-2)' }}>Test Scope *</label>
                {!form.run_all_cases && (
                  <select className="form-select" value={form.plan_id} onChange={e => setForm(p => ({ ...p, plan_id: e.target.value }))} style={{ marginBottom: 'var(--space-2)' }}>
                    <option value="">— Select a Test Plan —</option>
                    {plans?.map(plan => (
                      <option key={plan.id} value={plan.id}>{plan.name}</option>
                    ))}
                  </select>
                )}
                
                <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', fontSize: '0.85rem', cursor: 'pointer' }}>
                  <input 
                    type="checkbox" 
                    checked={form.run_all_cases} 
                    onChange={e => setForm(p => ({ ...p, run_all_cases: e.target.checked, plan_id: e.target.checked ? '' : p.plan_id }))} 
                  />
                  Run ALL test cases in the project ad-hoc ({allCases?.data?.length || 0} cases)
                </label>
              </div>

              <div className="form-group">
                <label className="form-label">Platforms</label>
                <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginBottom: 8 }}>
                  Each test case gets a sub-task per platform. Leave empty for single run.
                </p>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {['Android', 'iOS', 'Web', 'API'].map(p => {
                    const active = form.platforms.includes(p);
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setForm(prev => ({ ...prev, platforms: active ? prev.platforms.filter(x => x !== p) : [...prev.platforms, p] }))}
                        style={{
                          padding: '4px 14px', borderRadius: 16, fontSize: '0.8rem', fontWeight: 500,
                          border: '1.5px solid',
                          borderColor: active ? 'var(--color-primary)' : 'var(--color-border)',
                          background: active ? 'rgba(99,102,241,0.12)' : 'transparent',
                          color: active ? 'var(--color-primary-light)' : 'var(--color-text-muted)',
                          cursor: 'pointer', transition: 'all 0.15s',
                        }}
                      >
                        {active ? '✓ ' : ''}{p}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Environment</label>
                  <input className="form-input" value={form.environment.name} onChange={e => setForm(p => ({ ...p, environment: { ...p.environment, name: e.target.value } }))} placeholder="Staging" />
                </div>
                <div className="form-group">
                  <label className="form-label">Browser</label>
                  <input className="form-input" value={form.environment.browser} onChange={e => setForm(p => ({ ...p, environment: { ...p.environment, browser: e.target.value } }))} placeholder="Chrome 120" />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={() => createMutation.mutate(form)} disabled={!form.name || (!form.plan_id && !form.run_all_cases) || createMutation.isPending}>
                <Play size={16} /> Create & Run
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
