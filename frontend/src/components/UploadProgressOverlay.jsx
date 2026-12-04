import { useEffect, useState } from 'react';
import { MEDIA_UPLOAD_EVENT } from '../utils/cloudinary.js';

export default function UploadProgressOverlay() {
  const [uploads, setUploads] = useState({});
  const uploadCount = Object.keys(uploads).length;
  const progress = uploadCount
    ? Math.round(Object.values(uploads).reduce((total, upload) => total + (upload.progress || 0), 0) / uploadCount * 100)
    : 0;

  useEffect(() => {
    const handleUploadEvent = (event) => {
      const { type, id, progress: uploadProgress } = event.detail;
      setUploads((current) => {
        if (type === 'end') {
          const next = { ...current };
          delete next[id];
          return next;
        }
        return {
          ...current,
          [id]: { progress: type === 'progress' ? uploadProgress : 0 }
        };
      });
    };

    window.addEventListener(MEDIA_UPLOAD_EVENT, handleUploadEvent);
    return () => window.removeEventListener(MEDIA_UPLOAD_EVENT, handleUploadEvent);
  }, []);

  if (!uploadCount) return null;

  return (
    <div className="upload-progress-overlay" role="status" aria-live="polite" aria-busy="true">
      <div className="upload-progress-panel">
        <div className="upload-liquid-vessel" aria-hidden="true">
          <div
            className={`upload-liquid-fill${progress < 5 ? ' is-indeterminate' : ''}`}
            style={{ height: `${Math.max(progress, 8)}%` }}
          />
          <span className="upload-liquid-percent">{progress}%</span>
        </div>
        <h2>Uploading {uploadCount > 1 ? `${uploadCount} files` : 'media'}</h2>
        <p>{progress >= 100 ? 'Finishing upload...' : 'Please keep this page open while the upload completes.'}</p>
      </div>
    </div>
  );
}
