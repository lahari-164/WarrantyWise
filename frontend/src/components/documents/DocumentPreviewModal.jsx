import { useEffect } from 'react';
import { Download, ExternalLink, X } from 'lucide-react';
import { Button } from '../common/Button';
import { formatFileSize } from '../../utils/formatters';

export function DocumentPreviewModal({ preview, onClose, onDownload }) {
  useEffect(() => {
    if (!preview) return;
    const handleKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [preview, onClose]);

  if (!preview) return null;

  const isPdf = preview.contentType === 'application/pdf';
  const isImage = preview.contentType?.startsWith('image/');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-ink/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="doc-preview-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] bg-surface border border-border rounded-xl shadow-[var(--shadow-dropdown)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-border flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 id="doc-preview-title" className="text-sm font-semibold text-ink truncate">
              {preview.fileName}
            </h2>
            <p className="text-xs text-muted truncate">
              {preview.productName ? `${preview.productName} · ` : ''}
              {preview.typeLabel} · {formatFileSize(preview.size)}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              leftIcon={ExternalLink}
              onClick={() => window.open(preview.blobUrl, '_blank', 'noopener,noreferrer')}
            >
              <span className="hidden sm:inline">Open Tab</span>
            </Button>
            {onDownload && (
              <Button variant="secondary" size="sm" leftIcon={Download} onClick={onDownload}>
                <span className="hidden sm:inline">Download</span>
              </Button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-page transition-colors"
            >
              <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-page overflow-auto flex items-center justify-center p-3 sm:p-5 min-h-[320px]">
          {isPdf ? (
            <iframe
              src={preview.blobUrl}
              title={preview.fileName}
              className="w-full h-[70vh] rounded-lg border border-border bg-white"
            />
          ) : isImage ? (
            <img
              src={preview.blobUrl}
              alt={preview.fileName}
              className="max-h-[70vh] max-w-full rounded-lg border border-border bg-white object-contain"
            />
          ) : (
            <div className="text-center py-12">
              <p className="text-sm text-muted">Preview is not supported for this file type.</p>
              {onDownload && (
                <Button className="mt-4" size="sm" leftIcon={Download} onClick={onDownload}>
                  Download File
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
