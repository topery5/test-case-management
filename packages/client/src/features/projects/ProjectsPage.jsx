import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, FolderOpen, Users, BookOpen, Play, Trash2, ArrowRight, Settings } from 'lucide-react';
import { projectsApi } from '../../api';
import ConfirmModal from '../../components/ConfirmModal';

function PortalDropdown({ anchorRef, onClose, children }) {
  const menuRef = useRef(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });

  useEffect(() => {
    if (!anchorRef.current) return;
    const rect = anchorRef.current.getBoundingClientRect();
    const menuHeight = menuRef.current?.offsetHeight || 120;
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

function ProjectCard({ project, onDelete }) {
  const navigate = useNavigate();
  const [showMenu, setShowMenu] = useState(false);
  const btnRef = useRef(null);

  const COLORS = ['#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#a855f7', '#3b82f6', '#ec4899'];
  const color = project.color || COLORS[project.name.charCodeAt(0) % COLORS.length];

  return (
    <div
      className="card"
      style={{ cursor: 'pointer', position: 'relative', padding: 0 }}
    >
      {/* Color bar */}
      <div style={{ height: 4, background: color, borderTopLeftRadius: 'calc(var(--radius-lg) - 1px)', borderTopRightRadius: 'calc(var(--radius-lg) - 1px)' }} />

      <div style={{ padding: 'var(--space-5)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 'var(--space-3)' }}>
          <div
            style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)', background: `${color}25`, display: 'flex', alignItems: 'center', justifyContent: 'center', color }}
            onClick={() => navigate(`/projects/${project.id}/dashboard`)}
          >
            <FolderOpen size={20} />
          </div>
          <div>
            <button ref={btnRef} className="btn btn-ghost btn-icon btn-sm" onClick={e => { e.stopPropagation(); setShowMenu(p => !p); }}>
              <span style={{ fontSize: 18, letterSpacing: 2 }}>···</span>
            </button>
            {showMenu && (
              <PortalDropdown anchorRef={btnRef} onClose={() => setShowMenu(false)}>
                <div className="dropdown-item" onClick={() => { navigate(`/projects/${project.id}/settings`); setShowMenu(false); }}>
                  <Settings size={14} /> Settings
                </div>
                <div className="dropdown-divider" />
                <div className="dropdown-item danger" onClick={() => { onDelete(project.id); setShowMenu(false); }}>
                  <Trash2 size={14} /> Delete
                </div>
              </PortalDropdown>
            )}
          </div>
        </div>

        <div onClick={() => navigate(`/projects/${project.id}/dashboard`)}>
          <h3 style={{ marginBottom: 4 }}>{project.name}</h3>
          {project.jira_project_key && (
            <span className="badge" style={{ background: '#0052cc20', color: '#4c9aff', marginBottom: 8 }}>
              Jira: {project.jira_project_key}
            </span>
          )}
          <p style={{ fontSize: '0.8rem', marginBottom: 'var(--space-4)', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
            {project.description || 'No description provided.'}
          </p>

          <div style={{ display: 'flex', gap: 'var(--space-4)', color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <BookOpen size={13} /> {project.test_case_count || 0} cases
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Play size={13} /> {project.execution_count || 0} runs
            </span>
          </div>
        </div>

        <button
          className="btn btn-ghost btn-sm"
          style={{ marginTop: 'var(--space-4)', width: '100%', justifyContent: 'center', color: 'var(--color-text-muted)' }}
          onClick={() => navigate(`/projects/${project.id}/dashboard`)}
        >
          Open Project <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}

function CreateProjectModal({ onClose, onCreate }) {
  const [form, setForm] = useState({ name: '', slug: '', description: '', color: '#6366f1' });

  const COLORS = ['#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#a855f7', '#3b82f6', '#ec4899'];

  const handleNameChange = (name) => {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    setForm(p => ({ ...p, name, slug }));
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Create New Project</h2>
          <button className="btn btn-ghost btn-icon btn-sm" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div className="form-group">
            <label className="form-label">Project Name *</label>
            <input className="form-input" value={form.name} onChange={e => handleNameChange(e.target.value)} placeholder="E.g. E-Commerce Platform" autoFocus />
          </div>
          <div className="form-group">
            <label className="form-label">Slug *</label>
            <input className="form-input" value={form.slug} onChange={e => setForm(p => ({ ...p, slug: e.target.value }))} placeholder="e-commerce-platform" style={{ fontFamily: 'var(--font-mono)' }} />
            <span className="form-hint">Used in URLs. Only lowercase letters, numbers, and hyphens.</span>
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-textarea" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} placeholder="What will this project test?" rows={3} />
          </div>
          <div className="form-group">
            <label className="form-label">Project Color</label>
            <div style={{ display: 'flex', gap: 8 }}>
              {COLORS.map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setForm(p => ({ ...p, color: c }))}
                  style={{
                    width: 28, height: 28, borderRadius: '50%', background: c,
                    border: form.color === c ? `3px solid white` : '3px solid transparent',
                    cursor: 'pointer', outline: 'none', boxShadow: form.color === c ? `0 0 0 2px ${c}` : 'none',
                    transition: 'all var(--transition-fast)',
                  }}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-primary"
            onClick={() => onCreate(form)}
            disabled={!form.name || !form.slug}
          >
            <Plus size={16} /> Create Project
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ProjectsPage() {
  const [showCreate, setShowCreate] = useState(false);
  const [deletingProject, setDeletingProject] = useState(null);
  const queryClient = useQueryClient();

  const { data: projects, isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: projectsApi.list,
  });

  const createMutation = useMutation({
    mutationFn: projectsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setShowCreate(false);
      toast.success('Project created!');
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed to create project'),
  });

  const deleteMutation = useMutation({
    mutationFn: projectsApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setDeletingProject(null);
      toast.success('Project deleted');
    },
    onError: (err) => {
      console.error(err);
      toast.error(err.response?.data?.error || 'Failed to delete project');
      setDeletingProject(null);
    }
  });

  if (isLoading) return (
    <div className="loading-container">
      <div className="spinner" />
      Loading projects...
    </div>
  );

  return (
    <div className="page-content">
      <div className="page-header">
        <div className="page-title">
          <h1>Projects</h1>
          <p>Manage your test case management projects</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <Plus size={16} /> New Project
        </button>
      </div>

      {projects?.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📁</div>
          <h3>No projects yet</h3>
          <p>Create your first project to start organizing test cases and executions.</p>
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            <Plus size={16} /> Create First Project
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 'var(--space-4)' }}>
          {projects?.map(p => (
            <ProjectCard key={p.id} project={p} onDelete={(id) => setDeletingProject(p)} />
          ))}
        </div>
      )}

      {showCreate && (
        <CreateProjectModal
          onClose={() => setShowCreate(false)}
          onCreate={(data) => createMutation.mutate(data)}
        />
      )}

      {deletingProject && (
        <ConfirmModal
          title="Delete Project"
          message={`Are you sure you want to delete project '${deletingProject.name}'? This will permanently delete all test cases, executions, and data within it. This action cannot be undone.`}
          onClose={() => setDeletingProject(null)}
          onConfirm={() => deleteMutation.mutate(deletingProject.id)}
        />
      )}
    </div>
  );
}
