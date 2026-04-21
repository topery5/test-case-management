import { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';

export default function CaseFormModal({ initialData, projectId, suites, onClose, onSubmit }) {
  const [form, setForm] = useState({ 
    title: '', priority: 'medium', type: 'manual', status: 'active', 
    suite_id: '', description: '', preconditions: '', estimated_time: 5, labels: '' 
  });
  const [steps, setSteps] = useState([{ action: '', expected_result: '' }]);

  useEffect(() => {
    if (initialData) {
      setForm({
        title: initialData.title || '',
        priority: initialData.priority || 'medium',
        type: initialData.type || 'manual',
        status: initialData.status || 'active',
        suite_id: initialData.suite_id || '',
        description: initialData.description || '',
        preconditions: initialData.preconditions || '',
        estimated_time: initialData.estimated_time || 5,
        labels: initialData.labels ? initialData.labels.join(', ') : '',
      });
      if (initialData.steps && initialData.steps.length > 0) {
        setSteps(initialData.steps.map(s => ({ action: s.action, expected_result: s.expected_result || '' })));
      }
    }
  }, [initialData]);

  const addStep = () => setSteps(p => [...p, { action: '', expected_result: '' }]);
  const removeStep = (i) => setSteps(p => p.filter((_, idx) => idx !== i));
  const updateStep = (i, key, val) => setSteps(p => p.map((s, idx) => idx === i ? { ...s, [key]: val } : s));

  const handleSubmit = () => {
    const data = {
      ...form,
      suite_id: form.suite_id || undefined,
      estimated_time: parseInt(form.estimated_time) || 0,
      labels: form.labels.split(',').map(l => l.trim()).filter(Boolean),
      steps: steps.filter(s => s.action),
    };
    onSubmit(data);
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 9999 }}>
      <div className="modal modal-lg" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{initialData ? 'Edit Test Case' : 'New Test Case'}</h2>
          <button className="btn btn-ghost btn-icon btn-sm" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body" style={{ gap: 'var(--space-4)' }}>
          <div className="form-group">
            <label className="form-label">Title *</label>
            <input className="form-input" value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} placeholder="User can login with valid credentials" autoFocus />
          </div>

          <div className="grid-3">
            <div className="form-group">
              <label className="form-label">Priority</label>
              <select className="form-select" value={form.priority} onChange={e => setForm(p => ({ ...p, priority: e.target.value }))}>
                <option value="critical">🔴 Critical</option>
                <option value="high">🟠 High</option>
                <option value="medium">🟡 Medium</option>
                <option value="low">⚪ Low</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Type</label>
              <select className="form-select" value={form.type} onChange={e => setForm(p => ({ ...p, type: e.target.value }))}>
                <option value="manual">Manual</option>
                <option value="automated">Automated</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Feature</label>
              <select className="form-select" value={form.suite_id} onChange={e => setForm(p => ({ ...p, suite_id: e.target.value }))}>
                <option value="">— No Feature —</option>
                {suites?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-textarea" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} placeholder="What does this test case verify?" rows={2} />
          </div>

          <div className="form-group">
            <label className="form-label">Preconditions</label>
            <textarea className="form-textarea" value={form.preconditions} onChange={e => setForm(p => ({ ...p, preconditions: e.target.value }))} placeholder="List any setup steps required before this test..." rows={2} />
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Labels (comma-separated)</label>
              <input className="form-input" value={form.labels} onChange={e => setForm(p => ({ ...p, labels: e.target.value }))} placeholder="smoke, regression, critical" />
            </div>
            <div className="form-group">
              <label className="form-label">Estimated Time (min)</label>
              <input className="form-input" type="number" min={0} value={form.estimated_time} onChange={e => setForm(p => ({ ...p, estimated_time: e.target.value }))} />
            </div>
          </div>

          {/* Test Steps */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-3)' }}>
              <label className="form-label">Test Steps</label>
              <button className="btn btn-ghost btn-sm" onClick={addStep}><Plus size={14} /> Add Step</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              {steps.map((step, i) => (
                <div key={i} style={{ display: 'grid', gridTemplateColumns: '28px 1fr 1fr auto', gap: 'var(--space-2)', alignItems: 'start' }}>
                  <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--color-bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', color: 'var(--color-text-muted)', flexShrink: 0, marginTop: 6 }}>
                    {i + 1}
                  </div>
                  <input className="form-input" value={step.action} onChange={e => updateStep(i, 'action', e.target.value)} placeholder="Action step..." />
                  <input className="form-input" value={step.expected_result} onChange={e => updateStep(i, 'expected_result', e.target.value)} placeholder="Expected result..." />
                  <button className="btn btn-ghost btn-icon btn-sm" onClick={() => removeStep(i)} style={{ color: 'var(--color-danger)', marginTop: 2 }}>✕</button>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSubmit} disabled={!form.title}>
            {initialData ? 'Save Changes' : <><Plus size={16} /> Create Test Case</>}
          </button>
        </div>
      </div>
    </div>
  );
}
