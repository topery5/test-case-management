import { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Plus, Search, Filter, Download, Upload, ChevronRight, ChevronDown, Copy, Trash2, Eye, FolderTree, List, LayoutGrid, FolderPlus, Pencil, Folder, RefreshCw, Loader2 } from 'lucide-react';
import { testCasesApi, suitesApi, jiraApi } from '../../api';
import CaseFormModal from './CaseFormModal';
import ConfirmModal from '../../components/ConfirmModal';
import useAuthStore from '../../store/auth';
import useBasePath from '../../hooks/useBasePath';

const PRIORITY_MAP = { critical: '🔴', high: '🟠', medium: '🟡', low: '⚪' };

function PortalDropdown({ anchorRef, onClose, children }) {
  const menuRef = useRef(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });

  useEffect(() => {
    if (!anchorRef.current) return;
    const rect = anchorRef.current.getBoundingClientRect();
    const menuHeight = menuRef.current?.offsetHeight || 140;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow >= menuHeight
      ? rect.bottom + 4
      : rect.top - menuHeight - 4;
    const left = Math.min(rect.right - 160, window.innerWidth - 168);
    setPos({ top, left });
  }, [anchorRef]);

  return createPortal(
    <>
      <div style={{ position: 'fixed', inset: 0, zIndex: 1000 }} onClick={onClose} />
      <div
        ref={menuRef}
        className="dropdown-menu"
        style={{ position: 'fixed', top: pos.top, left: pos.left, zIndex: 1001, minWidth: 160 }}
      >
        {children}
      </div>
    </>,
    document.body
  );
}

function TestCaseRow({ tc, projectId, onDelete, onClone, buildPath }) {
  const navigate = useNavigate();
  const [showMenu, setShowMenu] = useState(false);
  const btnRef = useRef(null);

  return (
    <tr style={{ cursor: 'pointer' }}>
      <td onClick={() => navigate(buildPath(projectId, `/cases/${tc.id}`))}>
        <span className="font-mono text-xs" style={{ color: 'var(--color-text-muted)' }}>{tc.case_id}</span>
      </td>
      <td onClick={() => navigate(buildPath(projectId, `/cases/${tc.id}`))}>
        <div style={{ fontWeight: 500 }}>{tc.title}</div>
        {tc.suite_name && <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: 2 }}>📁 {tc.suite_name}</div>}
      </td>
      <td>
        <span className={`badge badge-${tc.priority}`}>{PRIORITY_MAP[tc.priority]} {tc.priority}</span>
      </td>
      <td>
        <span className={`badge badge-${tc.status}`}>{tc.status}</span>
      </td>
      <td>
        <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>{tc.type}</span>
      </td>
      <td>
        {tc.labels?.length > 0 && (
          <div className="chip-list">
            {tc.labels.slice(0, 2).map(l => <span key={l} className="chip">{l}</span>)}
            {tc.labels.length > 2 && <span className="chip">+{tc.labels.length - 2}</span>}
          </div>
        )}
      </td>
      <td style={{ width: 48 }}>
        <div onClick={e => e.stopPropagation()}>
          <button ref={btnRef} className="btn btn-ghost btn-icon btn-sm" onClick={() => setShowMenu(p => !p)}>···</button>
          {showMenu && (
            <PortalDropdown anchorRef={btnRef} onClose={() => setShowMenu(false)}>
              <div className="dropdown-item" onClick={() => { navigate(buildPath(projectId, `/cases/${tc.id}`)); setShowMenu(false); }}>
                <Eye size={14} /> View
              </div>
              <div className="dropdown-item" onClick={() => { onClone(tc.id); setShowMenu(false); }}>
                <Copy size={14} /> Clone
              </div>
              <div className="dropdown-divider" />
              <div className="dropdown-item danger" onClick={() => { onDelete(tc.id); setShowMenu(false); }}>
                <Trash2 size={14} /> Delete
              </div>
            </PortalDropdown>
          )}
        </div>
      </td>
    </tr>
  );
}



function SuiteSection({ suite, cases, projectId, onDeleteCase, onCloneCase, onEditSuite, onDeleteSuite, defaultOpen, canEdit, buildPath }) {
  const [expanded, setExpanded] = useState(defaultOpen ?? true);
  const navigate = useNavigate();
  const caseCount = cases.length;

  return (
    <div style={{ marginBottom: 'var(--space-2)' }}>
      <div
        onClick={() => setExpanded(p => !p)}
        style={{
          display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
          padding: '10px 16px', cursor: 'pointer',
          background: 'var(--color-bg-elevated)', borderRadius: 'var(--radius-md)',
          border: '1px solid var(--color-border)',
          transition: 'background 0.15s',
        }}
        onMouseEnter={e => e.currentTarget.style.background = 'var(--color-bg-hover)'}
        onMouseLeave={e => e.currentTarget.style.background = 'var(--color-bg-elevated)'}
      >
        <span style={{ color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center' }}>
          {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </span>
        <Folder size={16} style={{ color: 'var(--color-primary)' }} />
        <span style={{ fontWeight: 600, fontSize: '0.9rem', flex: 1 }}>
          {suite ? suite.name : 'Uncategorized'}
        </span>
        <span style={{
          fontSize: '0.7rem', padding: '2px 8px', borderRadius: 10,
          background: 'var(--color-primary-bg)', color: 'var(--color-primary)',
          fontWeight: 600,
        }}>
          {caseCount} case{caseCount !== 1 ? 's' : ''}
        </span>
        {suite && canEdit && (
          <div style={{ display: 'flex', gap: 2 }} onClick={e => e.stopPropagation()}>
            <button className="btn btn-ghost btn-icon btn-sm" title="Edit feature" onClick={() => onEditSuite(suite)}>
              <Pencil size={13} />
            </button>
            <button className="btn btn-ghost btn-icon btn-sm" title="Delete feature" style={{ color: 'var(--color-danger)' }}
              onClick={() => onDeleteSuite(suite)}>
              <Trash2 size={13} />
            </button>
          </div>
        )}
      </div>

      {expanded && caseCount > 0 && (
        <div style={{ paddingLeft: 'var(--space-3)', borderLeft: '2px solid var(--color-border)', marginLeft: 20, marginTop: 'var(--space-1)' }}>
          <div className="table-container" style={{ overflow: 'visible' }}>
            <table className="table" style={{ marginBottom: 0 }}>
              <thead>
                <tr>
                  <th style={{ width: 80 }}>ID</th>
                  <th>Title</th>
                  <th style={{ width: 100 }}>Priority</th>
                  <th style={{ width: 90 }}>Status</th>
                  <th style={{ width: 80 }}>Type</th>
                  <th style={{ width: 120 }}>Labels</th>
                  <th style={{ width: 48 }} />
                </tr>
              </thead>
              <tbody>
                {cases.map(tc => (
                  <TestCaseRow
                    key={tc.id}
                    tc={tc}
                    projectId={projectId}
                    onDelete={() => onDeleteCase(tc)}
                    onClone={() => onCloneCase(tc.id)}
                    buildPath={buildPath}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {expanded && caseCount === 0 && (
        <div style={{ paddingLeft: 38, marginTop: 'var(--space-1)', marginBottom: 'var(--space-1)' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', fontStyle: 'italic' }}>No test cases in this feature yet</span>
        </div>
      )}
    </div>
  );
}

function SuiteFormModal({ suite, onClose, onSubmit }) {
  const [name, setName] = useState(suite?.name || '');
  const [description, setDescription] = useState(suite?.description || '');

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 9999 }}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 440 }}>
        <div className="modal-header">
          <h2>{suite ? 'Edit Feature' : 'New Feature'}</h2>
          <button className="btn btn-ghost btn-icon btn-sm" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body" style={{ gap: 'var(--space-3)' }}>
          <div className="form-group">
            <label className="form-label">Feature Name *</label>
            <input className="form-input" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Register, Login, Payment" autoFocus />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-textarea" value={description} onChange={e => setDescription(e.target.value)} placeholder="Brief description of this feature..." rows={2} />
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={!name.trim()} onClick={() => onSubmit({ name: name.trim(), description })}>
            {suite ? 'Save' : <><Plus size={16} /> Create Feature</>}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TestCasesPage() {
  const { projectId } = useParams();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const canEdit = user?.role !== 'viewer';
  const { buildPath } = useBasePath();
  const [showCreate, setShowCreate] = useState(false);
  const [deletingTc, setDeletingTc] = useState(null);
  const [filters, setFilters] = useState({ search: '', priority: '', status: '', suite_id: '' });
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState('grouped');
  const [showSuiteForm, setShowSuiteForm] = useState(false);
  const [editingSuite, setEditingSuite] = useState(null);
  const [deletingSuite, setDeletingSuite] = useState(null);

  const { data: suitesData } = useQuery({ queryKey: ['suites', projectId], queryFn: () => suitesApi.list(projectId) });

  const { data, isLoading } = useQuery({
    queryKey: ['test-cases', projectId, filters, page],
    queryFn: () => testCasesApi.list(projectId, { ...filters, page, limit: 200 }),
    keepPreviousData: true,
  });

  const createMutation = useMutation({
    mutationFn: (d) => testCasesApi.create(projectId, d),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['test-cases', projectId] }); setShowCreate(false); toast.success('Test case created!'); },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => testCasesApi.delete(projectId, id),
    onSuccess: () => { 
      queryClient.invalidateQueries({ queryKey: ['test-cases', projectId] }); 
      setDeletingTc(null);
      toast.success('Deleted'); 
    },
    onError: (err) => {
      console.error(err);
      toast.error(err.response?.data?.error || 'Failed to delete test case');
      setDeletingTc(null);
    }
  });

  const cloneMutation = useMutation({
    mutationFn: (id) => testCasesApi.clone(projectId, id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['test-cases', projectId] }); toast.success('Test case cloned!'); },
  });

  const createSuiteMutation = useMutation({
    mutationFn: (d) => suitesApi.create(projectId, d),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['suites', projectId] }); setShowSuiteForm(false); toast.success('Feature created!'); },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed'),
  });

  const updateSuiteMutation = useMutation({
    mutationFn: ({ id, ...d }) => suitesApi.update(projectId, id, d),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suites', projectId] });
      queryClient.invalidateQueries({ queryKey: ['test-cases', projectId] });
      setEditingSuite(null);
      toast.success('Feature updated!');
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed'),
  });

  const deleteSuiteMutation = useMutation({
    mutationFn: (id) => suitesApi.delete(projectId, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suites', projectId] });
      queryClient.invalidateQueries({ queryKey: ['test-cases', projectId] });
      setDeletingSuite(null);
      toast.success('Feature deleted (cases moved to Uncategorized)');
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed'),
  });

  const reindexMutation = useMutation({
    mutationFn: () => testCasesApi.reindex(projectId),
    onSuccess: (d) => {
      queryClient.invalidateQueries({ queryKey: ['test-cases', projectId] });
      toast.success(`Reindexed ${d.total} test cases`);
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed'),
  });

  const syncJiraMutation = useMutation({
    mutationFn: () => jiraApi.syncAllCases(projectId),
    onSuccess: (d) => {
      queryClient.invalidateQueries({ queryKey: ['test-cases', projectId] });
      toast.success(`Jira sync: ${d.created} created, ${d.updated} updated${d.failed ? `, ${d.failed} failed` : ''}`);
    },
    onError: (err) => toast.error(err.response?.data?.error || 'No active Jira integration'),
  });

  const cases = data?.data || [];
  const pagination = data?.pagination;

  const groupedBySuite = useMemo(() => {
    if (!cases.length) return [];
    const suites = suitesData || [];
    const suiteMap = new Map();
    for (const s of suites) suiteMap.set(s.id, { suite: s, cases: [] });
    const uncategorized = { suite: null, cases: [] };

    for (const tc of cases) {
      if (tc.suite_id && suiteMap.has(tc.suite_id)) {
        suiteMap.get(tc.suite_id).cases.push(tc);
      } else {
        uncategorized.cases.push(tc);
      }
    }

    const result = [];
    for (const s of suites) {
      if (suiteMap.has(s.id)) result.push(suiteMap.get(s.id));
    }
    if (uncategorized.cases.length > 0) result.push(uncategorized);
    return result;
  }, [cases, suitesData]);

  return (
    <div className="page-content">
      <div className="page-header">
        <div className="page-title">
          <h1>Test Cases</h1>
          <p>{pagination?.total || 0} total test cases · {suitesData?.length || 0} features</p>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
          <div style={{ display: 'flex', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
            <button
              className="btn btn-ghost btn-sm"
              style={{ borderRadius: 0, background: viewMode === 'grouped' ? 'var(--color-primary-bg)' : 'transparent', color: viewMode === 'grouped' ? 'var(--color-primary)' : undefined }}
              onClick={() => setViewMode('grouped')}
              title="Group by feature"
            >
              <FolderTree size={14} />
            </button>
            <button
              className="btn btn-ghost btn-sm"
              style={{ borderRadius: 0, background: viewMode === 'flat' ? 'var(--color-primary-bg)' : 'transparent', color: viewMode === 'flat' ? 'var(--color-primary)' : undefined }}
              onClick={() => setViewMode('flat')}
              title="Flat list"
            >
              <List size={14} />
            </button>
          </div>
          <button
            className="btn btn-ghost btn-sm"
            title="Sync all test cases to Jira"
            onClick={() => syncJiraMutation.mutate()}
            disabled={syncJiraMutation.isPending}
            style={{ color: syncJiraMutation.isPending ? 'var(--color-text-muted)' : '#0052CC' }}
          >
            {syncJiraMutation.isPending ? <Loader2 size={14} className="spin" /> : <Upload size={14} />}
            <span style={{ fontSize: '0.75rem' }}>Jira</span>
          </button>
          {canEdit && (
            <>
              <button className="btn btn-ghost btn-sm" title="Reindex case IDs based on feature" onClick={() => reindexMutation.mutate()} disabled={reindexMutation.isPending}>
                <RefreshCw size={14} className={reindexMutation.isPending ? 'spin' : ''} />
              </button>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowSuiteForm(true)}>
                <FolderPlus size={14} /> New Feature
              </button>
              <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
                <Plus size={16} /> New Test Case
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 'var(--space-4)', padding: 'var(--space-4)' }}>
        <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="search-bar" style={{ flex: 1, minWidth: 200 }}>
            <Search size={15} />
            <input
              placeholder="Search test cases..."
              value={filters.search}
              onChange={e => { setFilters(p => ({ ...p, search: e.target.value })); setPage(1); }}
            />
          </div>
          <select className="form-select" style={{ width: 140 }} value={filters.priority} onChange={e => setFilters(p => ({ ...p, priority: e.target.value }))}>
            <option value="">All Priorities</option>
            <option value="critical">critical</option>
            <option value="high">high</option>
            <option value="medium">medium</option>
            <option value="low">low</option>
          </select>
          <select className="form-select" style={{ width: 140 }} value={filters.status} onChange={e => setFilters(p => ({ ...p, status: e.target.value }))}>
            <option value="">All Statuses</option>
            <option value="active">active</option>
            <option value="draft">draft</option>
            <option value="deprecated">deprecated</option>
          </select>
          {viewMode === 'flat' && (
            <select className="form-select" style={{ width: 160 }} value={filters.suite_id} onChange={e => setFilters(p => ({ ...p, suite_id: e.target.value }))}>
              <option value="">All Features</option>
              {suitesData?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="card"><div className="loading-container"><div className="spinner" /></div></div>
      ) : cases.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-icon">📋</div>
            <h3>No test cases found</h3>
            <p>Create a feature first, then add test cases to organize your testing.</p>
            <div style={{ display: 'flex', gap: 'var(--space-2)', justifyContent: 'center' }}>
              <button className="btn btn-secondary" onClick={() => setShowSuiteForm(true)}><FolderPlus size={16} /> Create Feature</button>
              <button className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus size={16} /> Create Test Case</button>
            </div>
          </div>
        </div>
      ) : viewMode === 'grouped' ? (
        /* Grouped by feature view */
        <div>
          {groupedBySuite.map((group, i) => (
            <SuiteSection
              key={group.suite?.id || 'uncategorized'}
              suite={group.suite}
              cases={group.cases}
              projectId={projectId}
              canEdit={canEdit}
              buildPath={buildPath}
              onDeleteCase={tc => setDeletingTc(tc)}
              onCloneCase={id => cloneMutation.mutate(id)}
              onEditSuite={s => setEditingSuite(s)}
              onDeleteSuite={s => setDeletingSuite(s)}
              defaultOpen
            />
          ))}
        </div>
      ) : (
        /* Flat table view */
        <div className="card" style={{ padding: 0 }}>
          <div className="table-container" style={{ overflow: 'visible' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Title</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Type</th>
                  <th>Labels</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {cases.map(tc => (
                  <TestCaseRow
                    key={tc.id}
                    tc={tc}
                    projectId={projectId}
                    onDelete={() => setDeletingTc(tc)}
                    onClone={() => cloneMutation.mutate(tc.id)}
                    buildPath={buildPath}
                  />
                ))}
              </tbody>
            </table>
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 'var(--space-2)', padding: 'var(--space-4)', borderTop: '1px solid var(--color-border)' }}>
              <button className="btn btn-secondary btn-sm" onClick={() => setPage(p => p - 1)} disabled={!pagination.hasPrev}>← Prev</button>
              <span style={{ padding: '5px 12px', fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>
                {pagination.page} / {pagination.totalPages}
              </span>
              <button className="btn btn-secondary btn-sm" onClick={() => setPage(p => p + 1)} disabled={!pagination.hasNext}>Next →</button>
            </div>
          )}
        </div>
      )}

      {showCreate && (
        <CaseFormModal
          projectId={projectId}
          suites={suitesData}
          onClose={() => setShowCreate(false)}
          onSubmit={(data) => createMutation.mutate(data)}
        />
      )}

      {deletingTc && (
        <ConfirmModal
          title="Delete Test Case"
          message={`Are you sure you want to delete test case '${deletingTc.title}'? This action cannot be undone.`}
          onClose={() => setDeletingTc(null)}
          onConfirm={() => deleteMutation.mutate(deletingTc.id)}
        />
      )}

      {showSuiteForm && (
        <SuiteFormModal
          onClose={() => setShowSuiteForm(false)}
          onSubmit={(d) => createSuiteMutation.mutate(d)}
        />
      )}

      {editingSuite && (
        <SuiteFormModal
          suite={editingSuite}
          onClose={() => setEditingSuite(null)}
          onSubmit={(d) => updateSuiteMutation.mutate({ id: editingSuite.id, ...d })}
        />
      )}

      {deletingSuite && (
        <ConfirmModal
          title="Delete Feature"
          message={`Delete feature "${deletingSuite.name}"? Test cases inside will be moved to Uncategorized.`}
          onClose={() => setDeletingSuite(null)}
          onConfirm={() => deleteSuiteMutation.mutate(deletingSuite.id)}
        />
      )}
    </div>
  );
}
