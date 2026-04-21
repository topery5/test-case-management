import { Trash2 } from 'lucide-react';

export default function ConfirmModal({ title, message, onClose, onConfirm, confirmText = 'Delete', danger = true }) {
  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 9999 }}>
      <div className="modal" style={{ maxWidth: 400 }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="btn btn-ghost btn-icon btn-sm" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <p>{message}</p>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button 
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} 
            style={danger ? { backgroundColor: 'var(--color-danger)', color: 'white' } : {}}
            onClick={() => { onConfirm(); onClose(); }}
          >
            {danger && <Trash2 size={16} />} {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
