import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ArrowLeft, Edit2, Copy, Clock, Tag, User } from 'lucide-react';
import { testCasesApi, suitesApi } from '../../api';
import CaseFormModal from './CaseFormModal';

export default function TestCaseDetailPage() {
  const { projectId, caseId } = useParams();
  const navigate = useNavigate();

  const { data: tc, isLoading } = useQuery({
    queryKey: ['test-case', projectId, caseId],
    queryFn: () => testCasesApi.get(projectId, caseId),
  });

  const { data: suitesData } = useQuery({ 
    queryKey: ['suites', projectId], 
    queryFn: () => suitesApi.list(projectId) 
  });

  const queryClient = useQueryClient();
  const updateMutation = useMutation({
    mutationFn: (data) => testCasesApi.update(projectId, caseId, data),
    onSuccess: () => { 
      queryClient.invalidateQueries({ queryKey: ['test-case', projectId, caseId] }); 
      queryClient.invalidateQueries({ queryKey: ['test-cases', projectId] });
      setShowEdit(false); 
      toast.success('Test case updated!'); 
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed to update test case'),
  });

  const [showEdit, setShowEdit] = useState(false);

  if (isLoading) return <div className="loading-container"><div className="spinner" /></div>;
  if (!tc) return <div className="page-content"><p>Test case not found.</p></div>;

  return (
    <div className="page-content">
      <div style={{ marginBottom: 'var(--space-4)' }}>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/projects/${projectId}/cases`)}>
          <ArrowLeft size={14} /> Back to Test Cases
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: 'var(--space-5)', alignItems: 'start' }}>
        {/* Main */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--space-4)' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-2)' }}>
                  <span className="font-mono text-xs" style={{ color: 'var(--color-primary-light)', background: 'rgba(99,102,241,0.12)', padding: '2px 8px', borderRadius: 4 }}>{tc.case_id}</span>
                  <span className={`badge badge-${tc.priority}`}>{tc.priority}</span>
                  <span className={`badge badge-${tc.status}`}>{tc.status}</span>
                  <span className="badge" style={{ background: 'var(--color-bg-elevated)', color: 'var(--color-text-secondary)' }}>{tc.type}</span>
                </div>
                <h1 style={{ fontSize: '1.4rem' }}>{tc.title}</h1>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowEdit(true)}>
                <Edit2 size={14} /> Edit
              </button>
            </div>

            {tc.description && (
              <div style={{ marginTop: 'var(--space-4)' }}>
                <p className="form-label" style={{ marginBottom: 6 }}>Description</p>
                <p style={{ color: 'var(--color-text-secondary)' }}>{tc.description}</p>
              </div>
            )}

            {tc.preconditions && (
              <div style={{ marginTop: 'var(--space-4)', padding: 'var(--space-3)', background: 'var(--color-bg-elevated)', borderRadius: 'var(--radius-md)', borderLeft: '3px solid var(--color-warning)' }}>
                <p className="form-label" style={{ marginBottom: 4 }}>Preconditions</p>
                <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>{tc.preconditions}</p>
              </div>
            )}

            {tc.labels?.length > 0 && (
              <div style={{ marginTop: 'var(--space-4)', display: 'flex', gap: 'var(--space-2)', alignItems: 'center', flexWrap: 'wrap' }}>
                <Tag size={14} style={{ color: 'var(--color-text-muted)' }} />
                {tc.labels.map(l => <span key={l} className="chip">{l}</span>)}
              </div>
            )}
          </div>

          {/* Test Steps */}
          {tc.steps?.length > 0 && (
            <div className="card">
              <h3 style={{ marginBottom: 'var(--space-4)' }}>Test Steps</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                {/* Header */}
                <div style={{ display: 'grid', gridTemplateColumns: '40px 1fr 1fr', gap: 'var(--space-3)', padding: '8px var(--space-3)', background: 'var(--color-bg-elevated)', borderRadius: 'var(--radius-md)', marginBottom: 'var(--space-2)' }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>#</span>
                  <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Action</span>
                  <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Expected Result</span>
                </div>
                {tc.steps.map((step, i) => (
                  <div key={step.id} style={{
                    display: 'grid', gridTemplateColumns: '40px 1fr 1fr', gap: 'var(--space-3)',
                    padding: 'var(--space-3)', borderBottom: i < tc.steps.length - 1 ? '1px solid var(--color-border)' : 'none',
                  }}>
                    <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(99,102,241,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-primary-light)' }}>
                      {i + 1}
                    </div>
                    <p style={{ fontSize: '0.875rem', color: 'var(--color-text-primary)' }}>{step.action}</p>
                    <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>{step.expected_result || '—'}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div className="card">
            <h4 style={{ marginBottom: 'var(--space-4)', fontSize: '0.875rem' }}>Details</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              {[
                { label: 'Suite', value: tc.suite_name || '—' },
                { label: 'Created by', value: tc.created_by_name || '—', icon: <User size={13} /> },
                { label: 'Assigned to', value: tc.assigned_to_name || 'Unassigned', icon: <User size={13} /> },
                { label: 'Estimated time', value: tc.estimated_time ? `${tc.estimated_time} min` : '—', icon: <Clock size={13} /> },
                { label: 'Version', value: `v${tc.version}` },
              ].map(({ label, value, icon }) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>{label}</span>
                  <span style={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 4 }}>{icon}{value}</span>
                </div>
              ))}
            </div>
          </div>

          {tc.jira_issue_key && (
            <div className="card" style={{ borderColor: 'rgba(76, 154, 255, 0.3)' }}>
              <h4 style={{ marginBottom: 'var(--space-3)', fontSize: '0.875rem', color: '#4c9aff' }}>🔗 Jira Link</h4>
              <span className="badge" style={{ background: '#0052cc20', color: '#4c9aff' }}>{tc.jira_issue_key}</span>
            </div>
          )}
        </div>
      </div>

      {showEdit && (
        <CaseFormModal
          initialData={tc}
          projectId={projectId}
          suites={suitesData}
          onClose={() => setShowEdit(false)}
          onSubmit={(data) => updateMutation.mutate(data)}
        />
      )}
    </div>
  );
}
