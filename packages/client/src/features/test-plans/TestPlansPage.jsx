import { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Plus, Calendar, Trash2, BookOpen, Play, ChevronDown, ChevronUp, CheckCircle2, XCircle, Clock, Settings2, Search, Check, Upload, Loader2 } from 'lucide-react';
import { plansApi, executionsApi, testCasesApi, jiraApi } from '../../api';
import { format } from 'date-fns';
import useAuthStore from '../../store/auth';
import useBasePath from '../../hooks/useBasePath';

const STATUS_COLORS = { draft: '#8b8fa8', active: '#22c55e', completed: '#6366f1', archived: '#52566b' };

function ExecutionRow({ exec, projectId, onDelete, isDeletingId, buildPath }) {
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const total = parseInt(exec.total_cases) || 0;
  const passed = parseInt(exec.passed) || 0;
  const failed = parseInt(exec.failed) || 0;
  const isDeleting = isDeletingId === exec.id;

  return (
    <div
      style={{
        display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
        padding: 'var(--space-2) var(--space-3)',
        background: 'var(--color-bg-elevated)', borderRadius: 'var(--radius-sm)',
        cursor: confirmDelete ? 'default' : 'pointer', position: 'relative',
        transition: 'background 0.15s',
      }}
      onClick={() => !confirmDelete && navigate(buildPath(projectId, `/executions/${exec.id}/run`))}
      onMouseEnter={e => { if (!confirmDelete) e.currentTarget.style.background = 'var(--color-bg-hover)'; }}
      onMouseLeave={e => { e.currentTarget.style.background = 'var(--color-bg-elevated)'; }}
    >
      {confirmDelete && (
        <div
          onClick={e => e.stopPropagation()}
          style={{
            position: 'absolute', inset: 0, background: 'rgba(15,15,25,0.88)',
            borderRadius: 'var(--radius-sm)', display: 'flex',
            alignItems: 'center', justifyContent: 'center', gap: 'var(--space-3)',
            zIndex: 10, backdropFilter: 'blur(4px)',
          }}
        >
          <Trash2 size={16} style={{ color: 'var(--color-danger)' }} />
          <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>Delete?</span>
          <div style={{ display: 'flex', gap: 'var(--space-1)' }}>
            <button className="btn btn-secondary btn-sm" style={{ padding: '2px 8px', fontSize: '0.7rem' }} onClick={(e) => { e.stopPropagation(); setConfirmDelete(false); }}>Cancel</button>
            <button className="btn btn-danger btn-sm" style={{ padding: '2px 8px', fontSize: '0.7rem' }} disabled={isDeleting} onClick={(e) => { e.stopPropagation(); onDelete(exec.id); setConfirmDelete(false); }}>
              {isDeleting ? '...' : 'Yes'}
            </button>
          </div>
        </div>
      )}

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: '0.8rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{exec.name}</div>
        <div style={{ fontSize: '0.65rem', color: 'var(--color-text-muted)', marginTop: 2 }}>
          {exec.created_at ? format(new Date(exec.created_at), 'MMM d, yyyy') : ''}
          {exec.build_version && ` · ${exec.build_version}`}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.7rem' }}>
          <CheckCircle2 size={12} style={{ color: 'var(--color-success)' }} />
          <span>{passed}</span>
          <XCircle size={12} style={{ color: 'var(--color-danger)', marginLeft: 4 }} />
          <span>{failed}</span>
          <Clock size={12} style={{ color: 'var(--color-text-muted)', marginLeft: 4 }} />
          <span>{total - passed - failed}</span>
        </div>
        <span className={`badge badge-${exec.status}`} style={{ fontSize: '0.6rem', padding: '1px 6px' }}>{exec.status}</span>
        {!confirmDelete && (
          <button
            onClick={(e) => { e.stopPropagation(); setConfirmDelete(true); }}
            disabled={isDeleting}
            title="Delete execution"
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center',
              padding: 3, borderRadius: 'var(--radius-sm)', transition: 'all 0.15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.color = 'var(--color-danger)'; e.currentTarget.style.background = 'var(--color-danger-bg)'; }}
            onMouseLeave={e => { e.currentTarget.style.color = 'var(--color-text-muted)'; e.currentTarget.style.background = 'none'; }}
          >
            <Trash2 size={12} />
          </button>
        )}
      </div>
    </div>
  );
}

function PlanCard({ plan, projectId, onDelete, isDeleting, onRun, onManageCases, onSyncJira, isSyncingJira, executions, onDeleteExecution, deletingExecId, buildPath }) {
  const caseCount = parseInt(plan.case_count) || 0;
  const planExecutions = executions.filter(e => e.plan_id === plan.id);
  const [showExecutions, setShowExecutions] = useState(false);
  const [confirmDeletePlan, setConfirmDeletePlan] = useState(false);

  return (
    <div className="card" style={{ position: 'relative', overflow: 'hidden' }}>
      {confirmDeletePlan && (
        <div
          onClick={() => setConfirmDeletePlan(false)}
          style={{
            position: 'absolute', inset: 0, background: 'rgba(15,15,25,0.88)',
            borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', gap: 'var(--space-3)',
            zIndex: 10, backdropFilter: 'blur(4px)',
          }}
        >
          <Trash2 size={28} style={{ color: 'var(--color-danger)' }} />
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>Delete this plan?</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>This cannot be undone.</div>
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            <button className="btn btn-secondary btn-sm" onClick={(e) => { e.stopPropagation(); setConfirmDeletePlan(false); }}>Cancel</button>
            <button className="btn btn-danger btn-sm" disabled={isDeleting} onClick={(e) => { e.stopPropagation(); onDelete(plan.id); }}>
              {isDeleting ? 'Deleting...' : 'Yes, Delete'}
            </button>
          </div>
        </div>
      )}
      <div style={{ height: 3, background: STATUS_COLORS[plan.status] || 'var(--color-primary)', position: 'absolute', top: 0, left: 0, right: 0 }} />
      <div style={{ paddingTop: 4 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 'var(--space-3)' }}>
          <div>
            <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', marginBottom: 6 }}>
              <span className={`badge badge-${plan.status}`}>{plan.status}</span>
              {plan.version && <span className="badge" style={{ background: 'rgba(99,102,241,0.1)', color: 'var(--color-primary-light)' }}>{plan.version}</span>}
            </div>
            <h3 style={{ fontSize: '1rem' }}>{plan.name}</h3>
            {plan.jira_issue_key && (
              <span style={{ fontSize: '0.7rem', color: '#0052CC', fontWeight: 600, marginTop: 2, display: 'inline-block' }}>
                🔗 {plan.jira_issue_key}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            <button
              className="btn btn-ghost btn-icon btn-sm"
              onClick={() => onSyncJira(plan.id)}
              disabled={isSyncingJira}
              title={plan.jira_issue_key ? `Synced: ${plan.jira_issue_key} — Click to update` : 'Push to Jira as Epic'}
              style={{ color: plan.jira_issue_key ? '#0052CC' : 'var(--color-text-muted)' }}
            >
              {isSyncingJira ? <Loader2 size={14} className="spin" /> : <Upload size={14} />}
            </button>
            <button className="btn btn-danger btn-icon btn-sm" onClick={() => setConfirmDeletePlan(true)}>
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        <p style={{ fontSize: '0.8rem', marginBottom: 'var(--space-4)', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
          {plan.description || 'No description'}
        </p>

        <div style={{ display: 'flex', gap: 'var(--space-4)', marginBottom: 'var(--space-4)', fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <BookOpen size={12} /> {caseCount} cases
          </span>
          {plan.start_date && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Calendar size={12} /> {format(new Date(plan.start_date), 'MMM d')} — {plan.end_date ? format(new Date(plan.end_date), 'MMM d, yyyy') : 'No end'}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: planExecutions.length > 0 ? 'var(--space-3)' : 0 }}>
          <button className="btn btn-secondary btn-sm" onClick={() => onManageCases(plan)} style={{ justifyContent: 'center' }}>
            <Settings2 size={14} /> Cases
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => onRun(plan)} disabled={caseCount === 0} style={{ flex: 1, justifyContent: 'center' }}>
            <Play size={14} /> Start Execution
          </button>
        </div>

        {planExecutions.length > 0 && (
          <div>
            <button
              onClick={() => setShowExecutions(!showExecutions)}
              style={{
                background: 'none', border: 'none', cursor: 'pointer', width: '100%',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: 'var(--space-2) 0', color: 'var(--color-text-muted)', fontSize: '0.75rem',
                borderTop: '1px solid var(--color-border)',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <Play size={12} /> {planExecutions.length} execution{planExecutions.length !== 1 ? 's' : ''}
              </span>
              {showExecutions ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
            {showExecutions && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)', paddingTop: 'var(--space-1)' }}>
                {planExecutions.map(exec => (
                  <ExecutionRow
                    key={exec.id}
                    exec={exec}
                    projectId={projectId}
                    onDelete={onDeleteExecution}
                    isDeletingId={deletingExecId}
                    buildPath={buildPath}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

const PRIORITY_MAP = { critical: '🔴', high: '🟠', medium: '🟡', low: '⚪' };

function ManageCasesModal({ plan, projectId, onClose, onSaved }) {
  const [search, setSearch] = useState('');
  const [filterLabel, setFilterLabel] = useState('');
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [initialIds, setInitialIds] = useState(new Set());
  const [loaded, setLoaded] = useState(false);

  const { data: allCasesData, isLoading: loadingCases } = useQuery({
    queryKey: ['test-cases', projectId, 'all-for-plan'],
    queryFn: () => testCasesApi.list(projectId, { limit: 5000 }),
  });

  const { isLoading: loadingPlan } = useQuery({
    queryKey: ['plan-detail', projectId, plan.id],
    queryFn: () => plansApi.get(projectId, plan.id),
    onSuccess: (planData) => {
      if (!loaded) {
        const ids = new Set((planData.cases || []).map(c => c.id));
        setSelectedIds(ids);
        setInitialIds(new Set(ids));
        setLoaded(true);
      }
    },
  });

  const allCases = allCasesData?.data || [];

  const allLabels = useMemo(() => {
    const labelSet = new Set();
    allCases.forEach(tc => (tc.labels || []).forEach(l => labelSet.add(l)));
    return [...labelSet].sort();
  }, [allCases]);

  const filtered = useMemo(() => {
    let result = allCases;
    if (filterLabel) {
      result = result.filter(tc => (tc.labels || []).includes(filterLabel));
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(tc => tc.title.toLowerCase().includes(q) || tc.case_id.toLowerCase().includes(q));
    }
    return result;
  }, [allCases, search, filterLabel]);

  const toggle = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    const idsToSelect = new Set(selectedIds);
    filtered.forEach(tc => idsToSelect.add(tc.id));
    setSelectedIds(idsToSelect);
  };

  const deselectAll = () => {
    if (filterLabel || search.trim()) {
      const filteredIds = new Set(filtered.map(tc => tc.id));
      setSelectedIds(prev => {
        const next = new Set(prev);
        filteredIds.forEach(id => next.delete(id));
        return next;
      });
    } else {
      setSelectedIds(new Set());
    }
  };

  const toAdd = [...selectedIds].filter(id => !initialIds.has(id));
  const toRemove = [...initialIds].filter(id => !selectedIds.has(id));
  const hasChanges = toAdd.length > 0 || toRemove.length > 0;

  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      if (toRemove.length > 0) {
        await plansApi.removeCases(projectId, plan.id, toRemove);
      }
      if (toAdd.length > 0) {
        await plansApi.addCases(projectId, plan.id, toAdd);
      }
      onSaved();
      toast.success(`Plan updated: ${selectedIds.size} test cases`);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update plan cases');
    } finally {
      setSaving(false);
    }
  };

  const isLoading = loadingCases || loadingPlan;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 600, maxHeight: '80vh', display: 'flex', flexDirection: 'column' }}>
        <div className="modal-header">
          <div>
            <h2>Manage Test Cases</h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: 2 }}>{plan.name}</p>
          </div>
          <button className="btn btn-ghost btn-icon btn-sm" onClick={onClose}>✕</button>
        </div>

        <div style={{ padding: '0 var(--space-5)', paddingBottom: 'var(--space-3)' }}>
          <div className="search-bar" style={{ marginBottom: 'var(--space-2)' }}>
            <Search size={15} />
            <input placeholder="Search test cases..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>

          {allLabels.length > 0 && (
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 'var(--space-2)' }}>
              {allLabels.map(label => (
                <button
                  key={label}
                  onClick={() => setFilterLabel(prev => prev === label ? '' : label)}
                  style={{
                    padding: '2px 10px', fontSize: '0.7rem', borderRadius: 12,
                    border: '1px solid',
                    borderColor: filterLabel === label ? 'var(--color-primary)' : 'var(--color-border)',
                    background: filterLabel === label ? 'rgba(99,102,241,0.12)' : 'transparent',
                    color: filterLabel === label ? 'var(--color-primary-light)' : 'var(--color-text-muted)',
                    cursor: 'pointer', transition: 'all 0.15s',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem' }}>
            <span style={{ color: 'var(--color-text-muted)' }}>
              {selectedIds.size} selected{(filterLabel || search.trim()) ? ` · showing ${filtered.length} of ${allCases.length}` : ` of ${allCases.length}`}
            </span>
            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
              <button className="btn btn-ghost btn-sm" style={{ fontSize: '0.75rem', padding: '2px 8px' }} onClick={selectAll}>
                Select {(filterLabel || search.trim()) ? 'Filtered' : 'All'}
              </button>
              <button className="btn btn-ghost btn-sm" style={{ fontSize: '0.75rem', padding: '2px 8px' }} onClick={deselectAll}>
                Deselect {(filterLabel || search.trim()) ? 'Filtered' : 'All'}
              </button>
            </div>
          </div>
        </div>

        <div className="modal-body" style={{ flex: 1, overflow: 'auto', paddingTop: 0 }}>
          {isLoading ? (
            <div className="loading-container"><div className="spinner" /></div>
          ) : filtered.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 'var(--space-6)', color: 'var(--color-text-muted)' }}>
              {allCases.length === 0 ? 'No test cases in this project. Create test cases first.' : 'No test cases match your search.'}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {filtered.map(tc => {
                const isSelected = selectedIds.has(tc.id);
                return (
                  <div
                    key={tc.id}
                    onClick={() => toggle(tc.id)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 'var(--space-3)',
                      padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-sm)',
                      cursor: 'pointer', transition: 'background 0.1s',
                      background: isSelected ? 'rgba(99,102,241,0.08)' : 'transparent',
                      border: '1px solid',
                      borderColor: isSelected ? 'rgba(99,102,241,0.3)' : 'transparent',
                    }}
                    onMouseEnter={e => { if (!isSelected) e.currentTarget.style.background = 'var(--color-bg-elevated)'; }}
                    onMouseLeave={e => { if (!isSelected) e.currentTarget.style.background = 'transparent'; }}
                  >
                    <div style={{
                      width: 20, height: 20, borderRadius: 'var(--radius-sm)', flexShrink: 0,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      border: isSelected ? 'none' : '2px solid var(--color-border)',
                      background: isSelected ? 'var(--color-primary)' : 'transparent',
                      transition: 'all 0.15s',
                    }}>
                      {isSelected && <Check size={13} style={{ color: '#fff' }} />}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '0.85rem', fontWeight: 500 }}>{tc.title}</div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', marginTop: 1, display: 'flex', gap: 'var(--space-2)', alignItems: 'center', flexWrap: 'wrap' }}>
                        <span className="font-mono">{tc.case_id}</span>
                        {tc.suite_name && <span>· {tc.suite_name}</span>}
                        {(tc.labels || []).length > 0 && (
                          <>
                            <span>·</span>
                            {tc.labels.map(l => (
                              <span key={l} style={{ padding: '0 5px', borderRadius: 8, fontSize: '0.6rem', background: 'var(--color-bg-elevated)', color: 'var(--color-text-muted)' }}>{l}</span>
                            ))}
                          </>
                        )}
                      </div>
                    </div>
                    <span className={`badge badge-${tc.priority}`} style={{ fontSize: '0.65rem', flexShrink: 0 }}>
                      {PRIORITY_MAP[tc.priority]} {tc.priority}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="modal-footer">
          {hasChanges && (
            <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginRight: 'auto' }}>
              {toAdd.length > 0 && `+${toAdd.length} to add`}
              {toAdd.length > 0 && toRemove.length > 0 && ', '}
              {toRemove.length > 0 && `−${toRemove.length} to remove`}
            </span>
          )}
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={!hasChanges || saving}>
            {saving ? 'Saving...' : `Save (${selectedIds.size} cases)`}
          </button>
        </div>
      </div>
    </div>
  );
}

const PLATFORM_OPTIONS = ['Android', 'iOS', 'Web', 'API'];

function PlatformPicker({ selected, onChange }) {
  const toggle = (p) => {
    onChange(selected.includes(p) ? selected.filter(x => x !== p) : [...selected, p]);
  };

  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {PLATFORM_OPTIONS.map(p => {
        const active = selected.includes(p);
        return (
          <button
            key={p}
            type="button"
            onClick={() => toggle(p)}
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
  );
}

function CreateRunModal({ plan, projectId, onClose, onCreate }) {
  const [form, setForm] = useState({
    name: `Run: ${plan.name}`,
    build_version: '',
    platforms: [],
    environment: { name: 'Staging', url: '', browser: 'Chrome', os: 'macOS' },
  });

  const caseCount = parseInt(plan.case_count) || 0;
  const totalRuns = caseCount * (form.platforms.length || 1);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Start Test Execution</h2>
          <button className="btn btn-ghost btn-icon btn-sm" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div className="form-group">
            <label className="form-label">Execution Name</label>
            <input className="form-input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label">Build / Version</label>
            <input className="form-input" value={form.build_version} onChange={e => setForm(p => ({ ...p, build_version: e.target.value }))} placeholder="v2.1.0-beta" />
          </div>

          <div className="form-group">
            <label className="form-label">Platforms</label>
            <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginBottom: 8 }}>
              Select platforms to test. Each test case will get a sub-task per platform.
            </p>
            <PlatformPicker selected={form.platforms} onChange={(platforms) => setForm(p => ({ ...p, platforms }))} />
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Environment</label>
              <input className="form-input" value={form.environment.name} onChange={e => setForm(p => ({ ...p, environment: { ...p.environment, name: e.target.value } }))} placeholder="Staging / Production" />
            </div>
            <div className="form-group">
              <label className="form-label">Browser</label>
              <input className="form-input" value={form.environment.browser} onChange={e => setForm(p => ({ ...p, environment: { ...p.environment, browser: e.target.value } }))} placeholder="Chrome 120" />
            </div>
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
            This will create <strong style={{ color: 'var(--color-text-secondary)' }}>{totalRuns} run items</strong> ({caseCount} cases{form.platforms.length > 0 ? ` × ${form.platforms.length} platforms` : ''}) from plan "{plan.name}".
          </p>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-primary"
            onClick={() => onCreate({ ...form, plan_id: plan.id })}
            disabled={!form.name}
          >
            <Play size={16} /> Create & Run
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TestPlansPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const canEdit = user?.role !== 'viewer';
  const { buildPath } = useBasePath();
  const [showCreate, setShowCreate] = useState(false);
  const [runPlan, setRunPlan] = useState(null);
  const [managePlan, setManagePlan] = useState(null);
  const [form, setForm] = useState({ name: '', description: '', status: 'draft', start_date: '', end_date: '', version: '' });
  const [deletingExecId, setDeletingExecId] = useState(null);

  const { data: plans, isLoading } = useQuery({
    queryKey: ['plans', projectId],
    queryFn: () => plansApi.list(projectId),
  });

  const { data: executions } = useQuery({
    queryKey: ['executions', projectId],
    queryFn: () => executionsApi.list(projectId),
  });

  const createMutation = useMutation({
    mutationFn: (d) => plansApi.create(projectId, d),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plans', projectId] });
      setShowCreate(false);
      setForm({ name: '', description: '', status: 'draft', start_date: '', end_date: '', version: '' });
      toast.success('Test plan created!');
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => plansApi.delete(projectId, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plans', projectId] });
      queryClient.invalidateQueries({ queryKey: ['executions', projectId] });
      toast.success('Plan deleted');
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed to delete plan'),
  });

  const deleteExecMutation = useMutation({
    mutationFn: (execId) => {
      setDeletingExecId(execId);
      return executionsApi.delete(projectId, execId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['executions', projectId] });
      setDeletingExecId(null);
      toast.success('Execution deleted');
    },
    onError: (err) => {
      setDeletingExecId(null);
      toast.error(err.response?.data?.error || 'Failed to delete execution');
    },
  });

  const syncJiraMutation = useMutation({
    mutationFn: (planId) => jiraApi.syncPlan(projectId, planId),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['plans', projectId] });
      toast.success(`Plan ${data.action} in Jira: ${data.key}`);
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed to sync plan to Jira'),
  });

  const createExecMutation = useMutation({
    mutationFn: (d) => executionsApi.create(projectId, d),
    onSuccess: (exec) => {
      queryClient.invalidateQueries({ queryKey: ['executions', projectId] });
      setRunPlan(null);
      toast.success('Execution started!');
      navigate(buildPath(projectId, `/executions/${exec.id}/run`));
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed'),
  });

  if (isLoading) return <div className="loading-container"><div className="spinner" /></div>;

  return (
    <div className="page-content">
      <div className="page-header">
        <div className="page-title">
          <h1>Test Plans</h1>
          <p>Organize test cases into release plans and milestones</p>
        </div>
        {canEdit && (
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            <Plus size={16} /> New Plan
          </button>
        )}
      </div>

      {plans?.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📋</div>
          <h3>No test plans yet</h3>
          <p>{canEdit ? 'Create a test plan to organize your test cases for a release cycle.' : 'No test plans have been created for this project yet.'}</p>
          {canEdit && <button className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus size={16} /> Create First Plan</button>}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 'var(--space-4)' }}>
          {plans.map(plan => (
            <PlanCard
              key={plan.id}
              plan={plan}
              projectId={projectId}
              onDelete={(id) => deleteMutation.mutate(id)}
              isDeleting={deleteMutation.isPending}
              onRun={setRunPlan}
              onManageCases={setManagePlan}
              onSyncJira={(planId) => syncJiraMutation.mutate(planId)}
              isSyncingJira={syncJiraMutation.isPending}
              buildPath={buildPath}
              executions={executions || []}
              onDeleteExecution={(execId) => deleteExecMutation.mutate(execId)}
              deletingExecId={deletingExecId}
            />
          ))}
        </div>
      )}

      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Create Test Plan</h2>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setShowCreate(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Plan Name *</label>
                <input className="form-input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Q1 2026 Regression Suite" autoFocus />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea className="form-textarea" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} rows={2} />
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select className="form-select" value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value }))}>
                    <option value="draft">Draft</option>
                    <option value="active">Active</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Version / Milestone</label>
                  <input className="form-input" value={form.version} onChange={e => setForm(p => ({ ...p, version: e.target.value }))} placeholder="v2.1.0" />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Start Date</label>
                  <input className="form-input" type="date" value={form.start_date} onChange={e => setForm(p => ({ ...p, start_date: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">End Date</label>
                  <input className="form-input" type="date" value={form.end_date} onChange={e => setForm(p => ({ ...p, end_date: e.target.value }))} />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={() => createMutation.mutate(form)} disabled={!form.name}>
                <Plus size={16} /> Create Plan
              </button>
            </div>
          </div>
        </div>
      )}

      {runPlan && (
        <CreateRunModal
          plan={runPlan}
          projectId={projectId}
          onClose={() => setRunPlan(null)}
          onCreate={(data) => createExecMutation.mutate(data)}
        />
      )}

      {managePlan && (
        <ManageCasesModal
          plan={managePlan}
          projectId={projectId}
          onClose={() => setManagePlan(null)}
          onSaved={() => queryClient.invalidateQueries({ queryKey: ['plans', projectId] })}
        />
      )}
    </div>
  );
}
