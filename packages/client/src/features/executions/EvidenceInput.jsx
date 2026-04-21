import { useState, useRef } from 'react';
import { Paperclip, X, Image as ImageIcon, FileText, Film, Loader2 } from 'lucide-react';
import { projectsApi } from '../../api';
import toast from 'react-hot-toast';

// Max dimensions & quality for auto-resize (images only)
const MAX_WIDTH = 1920;
const MAX_HEIGHT = 1080;
const JPEG_QUALITY = 0.82; // 82% quality — very good visually, ~60-70% smaller file
const MAX_VIDEO_MB = 200; // Videos upload as-is up to 200MB (server limit)
const MAX_OTHER_MB = 20;  // Other non-image, non-video files

/**
 * Resize an image File using Canvas API.
 * Returns a new File object with the same name but compressed JPEG data.
 */
function resizeImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);

      let { width, height } = img;

      // Scale down proportionally if larger than max
      if (width > MAX_WIDTH || height > MAX_HEIGHT) {
        const ratio = Math.min(MAX_WIDTH / width, MAX_HEIGHT / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob) return reject(new Error('Canvas toBlob failed'));
          // Keep the original filename but mark as jpeg
          const newName = file.name.replace(/\.[^.]+$/, '') + '.jpg';
          resolve(new File([blob], newName, { type: 'image/jpeg' }));
        },
        'image/jpeg',
        JPEG_QUALITY
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };

    img.src = url;
  });
}

export default function EvidenceInput({ projectId, value, onChange, placeholder = "What actually happened?", uploading, setUploading }) {
  const [actualResult, setActualResult] = useState(value?.actual_result || '');
  const [evidences, setEvidences] = useState(value?.evidences || []);
  const [uploadProgress, setUploadProgress] = useState('');
  const fileInputRef = useRef(null);

  const emitChange = (result, evs) => {
    onChange({ actual_result: result, evidences: evs });
  };

  const handleResultChange = (e) => {
    setActualResult(e.target.value);
    emitChange(e.target.value, evidences);
  };

  const handleFileSelect = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;

    setUploading(true);
    const newEvidences = [...evidences];

    for (let i = 0; i < files.length; i++) {
      let file = files[i];
      setUploadProgress(`Uploading ${i + 1}/${files.length}: ${file.name}`);

      // Auto-resize images before upload
      if (file.type.startsWith('image/')) {
        try {
          const originalMB = (file.size / 1024 / 1024).toFixed(1);
          file = await resizeImage(file);
          const newMB = (file.size / 1024 / 1024).toFixed(1);
          if (originalMB !== newMB) {
            console.log(`🗜️ Compressed ${files[i].name}: ${originalMB}MB → ${newMB}MB`);
          }
        } catch (err) {
          console.warn('Could not resize image, uploading original', err);
        }
      } else {
        // Non-image files: check by type
        const fileMB = file.size / 1024 / 1024;
        if (file.type.startsWith('video/')) {
          if (fileMB > MAX_VIDEO_MB) {
            toast.error(`Video "${file.name}" is ${fileMB.toFixed(1)}MB — max allowed is ${MAX_VIDEO_MB}MB.`);
            continue;
          }
          setUploadProgress(`Uploading video ${i + 1}/${files.length}: ${file.name} (${fileMB.toFixed(1)}MB) — this may take a while...`);
        } else {
          if (fileMB > MAX_OTHER_MB) {
            toast.error(`File "${file.name}" is ${fileMB.toFixed(1)}MB — max allowed is ${MAX_OTHER_MB}MB for non-image/video files.`);
            continue;
          }
        }
      }

      try {
        const res = await projectsApi.upload(projectId, file);
        newEvidences.push(res);
      } catch (err) {
        const msg = err.response?.data?.error || err.message || 'Upload failed';
        toast.error(`Failed to upload "${file.name}": ${msg}`);
        console.error('Failed to upload', file.name, err);
      }
    }

    setEvidences(newEvidences);
    emitChange(actualResult, newEvidences);
    setUploading(false);
    setUploadProgress('');

    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeEvidence = (index) => {
    const updated = evidences.filter((_, i) => i !== index);
    setEvidences(updated);
    emitChange(actualResult, updated);
  };

  const renderIcon = (type) => {
    if (type === 'image') return <ImageIcon size={14} />;
    if (type === 'video') return <Film size={14} />;
    return <FileText size={14} />;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
      <textarea
        className="form-textarea"
        value={actualResult}
        onChange={handleResultChange}
        placeholder={placeholder}
        rows={3}
        style={{ marginBottom: 0 }}
      />

      {/* Attachments List */}
      {evidences.length > 0 && (
        <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap', marginTop: 'var(--space-1)' }}>
          {evidences.map((ev, i) => (
            <div key={i} style={{
              display: 'flex', alignItems: 'center', gap: 6,
              background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border)',
              padding: '4px 8px', borderRadius: 'var(--radius-sm)', fontSize: '0.75rem'
            }}>
              {renderIcon(ev.type)}
              {ev.type === 'image' ? (
                <a href={ev.url} target="_blank" rel="noreferrer"
                  style={{ color: 'var(--color-text-primary)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <img
                    src={ev.url}
                    alt={ev.name}
                    style={{ height: 24, width: 'auto', borderRadius: 2, objectFit: 'cover' }}
                    onError={(e) => { e.target.style.display = 'none'; }}
                  />
                  {ev.name || `Image ${i + 1}`}
                </a>
              ) : (
                <a href={ev.url} target="_blank" rel="noreferrer" style={{ color: 'var(--color-text-primary)' }}>
                  {ev.name || `Attachment ${i + 1}`}
                </a>
              )}
              <button
                type="button"
                onClick={() => removeEvidence(i)}
                style={{ background: 'none', border: 'none', color: 'var(--color-danger)', cursor: 'pointer', display: 'flex' }}>
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Upload progress indicator */}
      {uploading && uploadProgress && (
        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Loader2 size={12} className="spin" />
          {uploadProgress}
        </div>
      )}

      {/* Action Bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
        <input
          type="file"
          ref={fileInputRef}
          style={{ display: 'none' }}
          multiple
          accept="image/*,video/*,.pdf,.zip,.log,.txt,.csv,.xlsx,.docx"
          onChange={handleFileSelect}
        />
        <button
          className="btn btn-ghost btn-sm"
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? <Loader2 size={14} className="spin" /> : <Paperclip size={14} />}
          {uploading ? 'Uploading...' : 'Attach Evidence'}
        </button>
        <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>
          Images auto-compressed · Videos up to {MAX_VIDEO_MB}MB · Other files up to {MAX_OTHER_MB}MB
        </span>
      </div>
    </div>
  );
}
