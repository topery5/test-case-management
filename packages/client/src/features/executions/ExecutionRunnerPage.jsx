import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ArrowLeft, CheckCircle2, XCircle, MinusCircle, SkipForward, Bug, ChevronDown, ChevronRight, Play, Smartphone, Globe, Cpu, Folder, Upload, Loader2 } from 'lucide-react';
import { executionsApi, jiraApi } from '../../api';
import EvidenceInput from './EvidenceInput';
import useAuthStore from '../../store/auth';
import useBasePath from '../../hooks/useBasePath';

const RESULT_BUTTONS = [
  { status: 'passed', label: 'Pass', icon: <CheckCircle2 size={15} />, color: 'var(--color-success)', bg: 'var(--color-success-bg)', border: 'rgba(34,197,94,0.3)' },
  { status: 'failed', label: 'Fail', icon: <XCircle size={15} />, color: 'var(--color-danger)', bg: 'var(--color-danger-bg)', border: 'rgba(239,68,68,0.3)' },
  { status: 'blocked', label: 'Block', icon: <MinusCircle size={15} />, color: 'var(--color-warning)', bg: 'var(--color-warning-bg)', border: 'rgba(245,158,11,0.3)' },
  { status: 'skipped', label: 'Skip', icon: <SkipForward size={15} />, color: 'var(--color-skipped)', bg: 'rgba(139,143,168,0.12)', border: 'rgba(139,143,168,0.2)' },
];

const PLATFORM_ICONS = {
  'Android': <Smartphone size={13} />,
  'iOS': <Smartphone size={13} />,
  'Web': <Globe size={13} />,
  'API': <Cpu size={13} />,
};

const PLATFORM_COLORS = {
  'Android': { bg: 'rgba(168,85,247,0.1)', color: '#a855f7', border: 'rgba(168,85,247,0.3)' },
  'iOS': { bg: 'rgba(0,122,255,0.1)', color: '#007aff', border: 'rgba(0,122,255,0.3)' },
  'Web': { bg: 'rgba(99,102,241,0.1)', color: '#6366f1', border: 'rgba(99,102,241,0.3)' },
  'API': { bg: 'rgba(245,158,11,0.1)', color: '#f59e0b', border: 'rgba(245,158,11,0.3)' },
};

function PlatformBadge({ platform }) {
  if (!platform) return null;
  const colors = PLATFORM_COLORS[platform] || { bg: 'var(--color-bg-elevated)', color: 'var(--color-text-muted)', border: 'var(--color-border)' };
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: '2px 8px', borderRadius: 10, fontSize: '0.7rem', fontWeight: 600,
      background: colors.bg, color: colors.color, border: `1px solid ${colors.border}`,
    }}>
      {PLATFORM_ICONS[platform] || null} {platform}
    </span>
  );
}

function RunCaseItem({ runCase, projectId, execId, onUpdated, hideCaseHeader = false }) {
  const { user } = useAuthStore();
  const canEdit = user?.role !== 'viewer';
  const [expanded, setExpanded] = useState(hideCaseHeader);
  const [defectKey, setDefectKey] = useState('');
  const [showDefect, setShowDefect] = useState(false);

  // Overall State
  const [overallResult, setOverallResult] = useState({ actual_result: runCase.actual_result || '', evidences: runCase.evidences || [] });
  const [comment, setComment] = useState(runCase.comment || '');
  
  // Step States
  const [stepResults, setStepResults] = useState(
    runCase.steps?.map(s => ({ step_id: s.id, status: s.status, actual_result: s.actual_result, evidences: s.evidences })) || []
  );

  const [showSaveAnim, setShowSaveAnim] = useState(false);
  const [uploadingSet, setUploadingSet] = useState(new Set());
  const uploading = uploadingSet.size > 0;
  const setUploadingFor = (key) => (val) => {
    setUploadingSet(prev => {
      const next = new Set(prev);
      if (val) next.add(key); else next.delete(key);
      return next;
    });
  };

  // Sync state from server data after refetch (without remounting, so expanded stays open)
  useEffect(() => {
    setOverallResult({ 
      actual_result: runCase.actual_result || '', 
      evidences: runCase.evidences || [] 
    });
    setComment(runCase.comment || '');
    setStepResults(
      runCase.steps?.map(s => ({ 
        step_id: s.id, status: s.status, 
        actual_result: s.actual_result, 
        evidences: s.evidences 
      })) || []
    );
  }, [runCase.updated_at]); // only re-sync when server confirms a save

  const updateMutation = useMutation({
    mutationFn: (data) => executionsApi.updateCase(projectId, execId, runCase.id, data),
    onSuccess: () => { 
      toast.success('Saved!'); 
      onUpdated(); // triggers refetch → updated_at changes → useEffect re-syncs state
      setShowSaveAnim(true);
      setTimeout(() => setShowSaveAnim(false), 1200);
    },
    onError: () => toast.error('Failed to save'),
  });

  const linkDefectMutation = useMutation({
    mutationFn: (data) => executionsApi.linkDefect(projectId, execId, runCase.id, data),
    onSuccess: () => { toast.success('Defect linked!'); setDefectKey(''); setShowDefect(false); onUpdated(); },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed'),
  });

  // Handle Overall
  const setOverallStatus = (status) => {
    updateMutation.mutate({ 
      status, 
      actual_result: overallResult.actual_result, 
      evidences: overallResult.evidences, 
      comment,
      step_results: stepResults 
    });
  };

  const handleSaveNotes = () => {
    updateMutation.mutate({ 
      actual_result: overallResult.actual_result, 
      evidences: overallResult.evidences, 
      comment,
      step_results: stepResults 
    });
  };

  // Handle Step
  const updateStep = (stepId, updates) => {
    setStepResults(prev => prev.map(sr => sr.step_id === stepId ? { ...sr, ...updates } : sr));
  };

  const saveStepStatus = (stepId, status) => {
    const updated = stepResults.map(sr => sr.step_id === stepId ? { ...sr, status } : sr);
    setStepResults(updated);
    updateMutation.mutate({ step_results: updated });
  };

  const priorityBadge = { critical: '🔴', high: '🟠', medium: '🟡', low: '⚪' };

  return (
    <div className={`run-case-item ${runCase.status}`} style={{ flexDirection: 'column', gap: 'var(--space-3)' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', width: '100%' }}>
        {!hideCaseHeader && (
          <button onClick={() => setExpanded(p => !p)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center' }}>
            {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>
        )}

        {!hideCaseHeader && (
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 2 }}>
              <span className="font-mono text-xs" style={{ color: 'var(--color-text-muted)' }}>{runCase.case_id}</span>
              <span style={{ fontSize: '0.7rem' }}>{priorityBadge[runCase.priority]}</span>
              {runCase.suite_name && <span className="text-xs text-muted">📁 {runCase.suite_name}</span>}
              {runCase.platform && <PlatformBadge platform={runCase.platform} />}
            </div>
            <h4 style={{ fontSize: '0.9rem', fontWeight: 500 }}>{runCase.title}</h4>
          </div>
        )}

        {hideCaseHeader && <div style={{ flex: 1 }} />}

        <span className={`badge badge-${runCase.status}`}>{runCase.status}</span>

        {canEdit && (
          <div style={{ display: 'flex', gap: 'var(--space-1)' }}>
            {RESULT_BUTTONS.map(btn => (
              <button
                key={btn.status}
                onClick={() => setOverallStatus(btn.status)}
                disabled={updateMutation.isPending || uploading}
                title={`Set Overall to ${btn.label}`}
                style={{
                  padding: '6px 12px', borderRadius: 'var(--radius-sm)',
                  border: `1px solid ${runCase.status === btn.status ? btn.border : 'var(--color-border)'}`,
                  background: runCase.status === btn.status ? btn.bg : 'transparent',
                  color: runCase.status === btn.status ? btn.color : 'var(--color-text-muted)',
                  cursor: 'pointer', fontSize: '0.8rem', fontWeight: 500,
                  display: 'flex', alignItems: 'center', gap: 4,
                }}
              >
                {btn.icon} {btn.label}
              </button>
            ))}
          </div>
        )}

        <button
          className="btn btn-ghost btn-sm"
          onClick={() => setShowDefect(p => !p)}
          title="Link Jira defect"
          style={{ color: 'var(--color-danger)' }}
        >
          <Bug size={14} />
        </button>
      </div>

      {/* Defect link bar */}
      {showDefect && (
        <div style={{ display: 'flex', gap: 'var(--space-2)', paddingLeft: hideCaseHeader ? 0 : 32 }}>
          <input
            className="form-input"
            value={defectKey}
            onChange={e => setDefectKey(e.target.value.toUpperCase())}
            placeholder="Jira issue key, e.g. PROJ-123"
            style={{ maxWidth: 240 }}
          />
          <button className="btn btn-danger btn-sm" onClick={() => linkDefectMutation.mutate({ jiraIssueKey: defectKey })} disabled={!defectKey}>
            <Bug size={13} /> Link
          </button>
          {runCase.defect_keys?.length > 0 && (
            <div className="chip-list" style={{ marginLeft: 'var(--space-2)' }}>
              {runCase.defect_keys.map(k => (
                <span key={k} className="chip" style={{ color: 'var(--color-danger)', borderColor: 'rgba(239,68,68,0.3)', background: 'var(--color-danger-bg)' }}>
                  🐛 {k}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Steps table */}
      {expanded && (
        <div style={{ paddingLeft: hideCaseHeader ? 0 : 32 }}>
          {runCase.steps?.length > 0 && (
            <div style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
              {/* Table header */}
              <div style={{
                display: 'grid', gridTemplateColumns: '40px 1fr 1fr 1fr auto',
                background: 'var(--color-bg-elevated)', borderBottom: '1px solid var(--color-border)',
                fontSize: '0.68rem', fontWeight: 700, color: 'var(--color-text-muted)',
                textTransform: 'uppercase', letterSpacing: '0.05em',
              }}>
                <div style={{ padding: '8px 10px' }}>#</div>
                <div style={{ padding: '8px 10px' }}>Action</div>
                <div style={{ padding: '8px 10px' }}>Expected Result</div>
                <div style={{ padding: '8px 10px' }}>Comment / Evidence</div>
                <div style={{ padding: '8px 10px', textAlign: 'center' }}>Status</div>
              </div>

              {/* Table rows */}
              {runCase.steps.map((step, index) => {
                const sr = stepResults.find(s => s.step_id === step.id) || {};
                const statusColor = sr.status === 'passed' ? 'var(--color-success)' : sr.status === 'failed' ? 'var(--color-danger)' : sr.status === 'blocked' ? 'var(--color-warning)' : 'transparent';
                return (
                  <div key={step.id} style={{
                    display: 'grid', gridTemplateColumns: '40px 1fr 1fr 1fr auto',
                    borderBottom: index < runCase.steps.length - 1 ? '1px solid var(--color-border)' : 'none',
                    borderLeft: `3px solid ${statusColor}`,
                    alignItems: 'stretch',
                  }}>
                    {/* # */}
                    <div style={{ padding: '10px', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text-muted)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center' }}>
                      {index + 1}
                    </div>
                    {/* Action */}
                    <div style={{ padding: '10px', fontSize: '0.82rem', borderLeft: '1px solid var(--color-border)' }}>
                      {step.action}
                    </div>
                    {/* Expected */}
                    <div style={{ padding: '10px', fontSize: '0.82rem', color: 'var(--color-text-secondary)', borderLeft: '1px solid var(--color-border)' }}>
                      {step.expected_result || '—'}
                    </div>
                    {/* Evidence */}
                    <div style={{ padding: '8px 10px', borderLeft: '1px solid var(--color-border)' }}>
                      <EvidenceInput
                        key={`step-${step.id}`}
                        projectId={projectId}
                        value={{ actual_result: sr.actual_result || '', evidences: sr.evidences || [] }}
                        onChange={(res) => updateStep(step.id, res)}
                        placeholder="Comment..."
                        uploading={uploadingSet.has(step.id)}
                        setUploading={setUploadingFor(step.id)}
                      />
                    </div>
                    {/* Status buttons */}
                    {canEdit && (
                      <div style={{ padding: '8px 6px', borderLeft: '1px solid var(--color-border)', display: 'flex', flexDirection: 'column', gap: 3, alignItems: 'center', justifyContent: 'flex-start' }}>
                        {RESULT_BUTTONS.map(btn => (
                          <button
                            key={btn.status}
                            onClick={() => saveStepStatus(step.id, btn.status)}
                            disabled={updateMutation.isPending}
                            title={btn.label}
                            style={{
                              width: 32, height: 28, borderRadius: 'var(--radius-sm)',
                              border: `1px solid ${sr.status === btn.status ? btn.border : 'var(--color-border)'}`,
                              background: sr.status === btn.status ? btn.bg : 'transparent',
                              color: sr.status === btn.status ? btn.color : 'var(--color-text-muted)',
                              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                            }}
                          >
                            {btn.icon}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Overall comment & save */}
          <div style={{ marginTop: 'var(--space-3)', display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
            <input
              className="form-input"
              value={comment}
              onChange={e => setComment(e.target.value)}
              placeholder="Overall comment..."
              style={{ flex: 1, fontSize: '0.82rem' }}
            />
            <button
              className={`btn btn-sm ${showSaveAnim ? 'btn-primary' : 'btn-secondary'}`}
              onClick={handleSaveNotes}
              disabled={uploading || updateMutation.isPending}
            >
              {updateMutation.isPending ? 'Saving...' : showSaveAnim ? 'Saved ✓' : 'Save All'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function PlatformRunItem({ rc, projectId, execId, onUpdated }) {
  const [open, setOpen] = useState(false);
  const colors = PLATFORM_COLORS[rc.platform] || { bg: 'var(--color-bg-elevated)', color: 'var(--color-text-muted)', border: 'var(--color-border)' };

  return (
    <div style={{ marginBottom: 'var(--space-1)' }}>
      <div
        onClick={() => setOpen(p => !p)}
        style={{
          display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
          padding: '6px 10px', cursor: 'pointer', borderRadius: 'var(--radius-sm)',
          background: open ? colors.bg : 'transparent',
          transition: 'background 0.15s',
        }}
        onMouseEnter={e => { if (!open) e.currentTarget.style.background = 'var(--color-bg-elevated)'; }}
        onMouseLeave={e => { if (!open) e.currentTarget.style.background = 'transparent'; }}
      >
        <span style={{ color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center' }}>
          {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </span>
        <PlatformBadge platform={rc.platform} />
        <span className={`badge badge-${rc.status}`} style={{ fontSize: '0.6rem', padding: '1px 6px' }}>{rc.status}</span>
        {rc.assigned_to_name && <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>→ {rc.assigned_to_name}</span>}
      </div>
      {open && (
        <div style={{ paddingLeft: 'var(--space-4)', marginTop: 'var(--space-1)' }}>
          <RunCaseItem
            runCase={rc}
            projectId={projectId}
            execId={execId}
            onUpdated={onUpdated}
            hideCaseHeader
          />
        </div>
      )}
    </div>
  );
}

function GroupedCaseItem({ testCaseId, platformCases, projectId, execId, onUpdated }) {
  const [expanded, setExpanded] = useState(false);
  const first = platformCases[0];
  const priorityBadge = { critical: '🔴', high: '🟠', medium: '🟡', low: '⚪' };

  const allPassed = platformCases.every(rc => rc.status === 'passed');
  const anyFailed = platformCases.some(rc => rc.status === 'failed');
  const allUntested = platformCases.every(rc => rc.status === 'untested');
  const groupStatus = allPassed ? 'passed' : anyFailed ? 'failed' : allUntested ? 'untested' : 'in_progress';

  return (
    <div style={{ marginBottom: 'var(--space-2)' }}>
      <div
        className={`run-case-item ${groupStatus}`}
        style={{ cursor: 'pointer', marginBottom: 0 }}
        onClick={() => setExpanded(p => !p)}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', width: '100%' }}>
          <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center' }}>
            {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 2 }}>
              <span className="font-mono text-xs" style={{ color: 'var(--color-text-muted)' }}>{first.case_id}</span>
              <span style={{ fontSize: '0.7rem' }}>{priorityBadge[first.priority]}</span>
              {first.suite_name && <span className="text-xs text-muted">📁 {first.suite_name}</span>}
            </div>
            <h4 style={{ fontSize: '0.9rem', fontWeight: 500 }}>{first.title}</h4>
          </div>
          <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
            {platformCases.map(rc => (
              <span key={rc.id} style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                <PlatformBadge platform={rc.platform} />
                <span className={`badge badge-${rc.status}`} style={{ fontSize: '0.6rem', padding: '1px 6px' }}>{rc.status}</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {expanded && (
        <div style={{ paddingLeft: 'var(--space-4)', borderLeft: '2px solid var(--color-border)', marginLeft: 'var(--space-4)', marginTop: 'var(--space-1)' }}>
          {platformCases.map(rc => (
            <PlatformRunItem
              key={rc.id}
              rc={rc}
              projectId={projectId}
              execId={execId}
              onUpdated={onUpdated}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SuiteRunSection({ suiteGroup, projectId, execId, onUpdated, hasPlatforms }) {
  const [expanded, setExpanded] = useState(true);
  const allCases = suiteGroup.items.flatMap(item =>
    item.type === 'grouped' ? item.platformCases : [item.rc]
  );
  const passed = allCases.filter(rc => rc.status === 'passed').length;
  const failed = allCases.filter(rc => rc.status === 'failed').length;
  const total = allCases.length;
  const tested = allCases.filter(rc => rc.status !== 'untested').length;

  return (
    <div style={{ marginBottom: 'var(--space-3)' }}>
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
          {suiteGroup.name || 'Uncategorized'}
        </span>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: '0.7rem' }}>
          {passed > 0 && <span className="badge badge-passed" style={{ padding: '1px 6px' }}>{passed} passed</span>}
          {failed > 0 && <span className="badge badge-failed" style={{ padding: '1px 6px' }}>{failed} failed</span>}
          <span style={{
            padding: '2px 8px', borderRadius: 10,
            background: 'var(--color-primary-bg)', color: 'var(--color-primary)',
            fontWeight: 600,
          }}>
            {tested}/{total}
          </span>
        </div>
      </div>

      {expanded && (
        <div style={{ paddingLeft: 'var(--space-3)', borderLeft: '2px solid var(--color-border)', marginLeft: 20, marginTop: 'var(--space-1)' }}>
          {suiteGroup.items.map(item =>
            item.type === 'grouped' ? (
              <GroupedCaseItem
                key={item.testCaseId}
                testCaseId={item.testCaseId}
                platformCases={item.platformCases}
                projectId={projectId}
                execId={execId}
                onUpdated={onUpdated}
              />
            ) : (
              <RunCaseItem
                key={item.rc.id}
                runCase={item.rc}
                projectId={projectId}
                execId={execId}
                onUpdated={onUpdated}
              />
            )
          )}
        </div>
      )}
    </div>
  );
}

export default function ExecutionRunnerPage() {
  const { projectId, execId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { buildPath, isEmbed } = useBasePath();

  const { data: exec } = useQuery({
    queryKey: ['execution', projectId, execId],
    queryFn: () => executionsApi.get(projectId, execId),
  });

  const { data: runCases, refetch } = useQuery({
    queryKey: ['run-cases', projectId, execId],
    queryFn: () => executionsApi.listCases(projectId, execId),
    refetchInterval: 10000,
  });

  const updateExecMutation = useMutation({
    mutationFn: (data) => executionsApi.update(projectId, execId, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['execution', projectId, execId] }),
  });

  const syncJiraMutation = useMutation({
    mutationFn: () => jiraApi.syncExecution(projectId, execId),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['execution', projectId, execId] });
      toast.success(`Execution ${data.action} in Jira: ${data.key}`);
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed to sync to Jira'),
  });

  const hasPlatforms = useMemo(() => runCases?.some(rc => rc.platform) || false, [runCases]);

  const groupedCases = useMemo(() => {
    if (!runCases || !hasPlatforms) return null;
    const map = new Map();
    for (const rc of runCases) {
      const key = rc.test_case_id;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(rc);
    }
    return [...map.entries()];
  }, [runCases, hasPlatforms]);

  const groupedBySuite = useMemo(() => {
    if (!runCases) return [];
    const suiteMap = new Map();

    const items = hasPlatforms && groupedCases
      ? groupedCases.map(([testCaseId, platformCases]) => ({ type: 'grouped', testCaseId, platformCases, first: platformCases[0] }))
      : (runCases || []).map(rc => ({ type: 'single', rc, first: rc }));

    for (const item of items) {
      const suiteName = item.first.suite_name || null;
      const suiteId = item.first.suite_id || '__uncategorized__';
      if (!suiteMap.has(suiteId)) suiteMap.set(suiteId, { name: suiteName, items: [] });
      suiteMap.get(suiteId).items.push(item);
    }
    return [...suiteMap.values()];
  }, [runCases, hasPlatforms, groupedCases]);

  const total = runCases?.length || 0;
  const summary = runCases?.reduce((acc, rc) => {
    acc[rc.status] = (acc[rc.status] || 0) + 1;
    return acc;
  }, {}) || {};

  const passed = summary.passed || 0;
  const failed = summary.failed || 0;
  const blocked = summary.blocked || 0;
  const untested = summary.untested || 0;
  const passRate = total > 0 ? Math.round(passed / total * 100) : 0;

  return (
    <div className="page-content">
      <div style={{ marginBottom: 'var(--space-4)', display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate(buildPath(projectId, '/executions'))}>
          <ArrowLeft size={14} /> Executions
        </button>
        <span style={{ color: 'var(--color-text-muted)' }}>/</span>
        <span style={{ fontWeight: 500 }}>{exec?.name}</span>
        {exec && <span className={`badge badge-${exec.status}`}>{exec.status}</span>}
      </div>

      {/* Stats bar */}
      <div className="card" style={{ marginBottom: 'var(--space-4)', padding: 'var(--space-4)' }}>
        <div style={{ display: 'flex', gap: 'var(--space-6)', alignItems: 'center', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: '1.8rem', fontWeight: 700, lineHeight: 1 }}>{passRate}%</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: 2 }}>Pass Rate</div>
          </div>
          <div style={{ height: 40, width: 1, background: 'var(--color-border)' }} />
          {[
            { label: 'Passed', value: passed, color: 'var(--color-success)' },
            { label: 'Failed', value: failed, color: 'var(--color-danger)' },
            { label: 'Blocked', value: blocked, color: 'var(--color-warning)' },
            { label: 'Untested', value: untested, color: 'var(--color-info)' },
            { label: 'Total', value: total, color: 'var(--color-text-secondary)' },
          ].map(({ label, value, color }) => (
            <div key={label}>
              <div style={{ fontSize: '1.2rem', fontWeight: 700, color }}>{value}</div>
              <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>{label}</div>
            </div>
          ))}

          <div style={{ flex: 1 }} />

          <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => syncJiraMutation.mutate()}
              disabled={syncJiraMutation.isPending}
              title={exec?.jira_issue_key ? `Synced: ${exec.jira_issue_key} — Click to update` : 'Push results to Jira'}
              style={{ color: exec?.jira_issue_key ? '#0052CC' : 'var(--color-text-muted)' }}
            >
              {syncJiraMutation.isPending ? <Loader2 size={14} className="spin" /> : <Upload size={14} />}
              <span style={{ fontSize: '0.75rem' }}>{exec?.jira_issue_key ? exec.jira_issue_key : 'Jira'}</span>
            </button>
            {exec?.status === 'pending' && (
              <button className="btn btn-primary btn-sm" onClick={() => updateExecMutation.mutate({ status: 'in_progress' })}>
                <Play size={14} /> Start
              </button>
            )}
            {exec?.status === 'in_progress' && (
              <button className="btn btn-secondary btn-sm" onClick={() => updateExecMutation.mutate({ status: 'completed' })}>
                <CheckCircle2 size={14} /> Complete
              </button>
            )}
          </div>
        </div>

        <div className="progress-bar" style={{ marginTop: 'var(--space-3)' }}>
          <div style={{ display: 'flex', height: '100%' }}>
            <div style={{ width: `${passRate}%`, background: 'var(--color-success)', borderRadius: 99, transition: 'width 0.5s ease' }} />
          </div>
        </div>
      </div>

      {/* Run Cases grouped by feature */}
      <div>
        {groupedBySuite.map((suiteGroup, gi) => (
          <SuiteRunSection key={suiteGroup.name || gi} suiteGroup={suiteGroup} projectId={projectId} execId={execId} onUpdated={refetch} hasPlatforms={hasPlatforms} />
        ))}
      </div>
    </div>
  );
}
