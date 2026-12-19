import { useRef } from 'react';
import { FileText, RefreshCw, Trash2, Upload, X } from 'lucide-react';
import { ALLOWED_DOCUMENT_ACCEPT } from '../../utils/constants';
import { formatDateOnly, formatFileSize } from '../../utils/formatters';
import { Button } from '../common/Button';

export function DocumentSlot({
  label,
  description,
  existingDoc,
  selectedFile,
  error,
  maxFileSizeBytes,
  isBusy = false,
  uploadProgress = null,
  disabled = false,
  onSelectFile,
  onClearSelected,
  onRequestRemoveExisting,
}) {
  const inputRef = useRef(null);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      onSelectFile(file);
    }
    // Reset input so choosing the same file again triggers onChange
    event.target.value = '';
  };

  return (
    <div
      className={`rounded-xl border p-4 transition-colors ${
        error ? 'border-error bg-[#FEF2F2]/40' : 'border-border bg-page/50'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={ALLOWED_DOCUMENT_ACCEPT}
        onChange={handleFileChange}
        className="sr-only"
        disabled={disabled || isBusy}
      />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink">{label}</p>
          <p className="text-xs text-muted mt-0.5">{description}</p>
        </div>
        <span className="text-[11px] font-medium text-muted bg-surface border border-border rounded-md px-2 py-0.5 whitespace-nowrap shrink-0">
          Max {formatFileSize(maxFileSizeBytes)}
        </span>
      </div>

      {/* Selected local file (Add mode) */}
      {selectedFile && !existingDoc && (
        <div className="mt-3 flex items-center justify-between gap-3 bg-surface border border-mint-soft rounded-lg px-3 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="h-4 w-4 text-primary shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink truncate">{selectedFile.name}</p>
              <p className="text-[11px] text-muted">{formatFileSize(selectedFile.size)} · Ready to upload</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClearSelected}
            disabled={disabled || isBusy}
            aria-label={`Remove selected ${label}`}
            className="p-1 rounded-md text-muted hover:text-error hover:bg-[#FEF2F2] transition-colors shrink-0"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Existing server document (Edit mode) */}
      {existingDoc && (
        <div className="mt-3 space-y-2.5">
          <div className="flex items-center gap-2.5 bg-surface border border-border rounded-lg px-3 py-2.5">
            <FileText className="h-4 w-4 text-primary shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-ink truncate">{existingDoc.fileName}</p>
              <p className="text-[11px] text-muted">
                {formatFileSize(existingDoc.size)} · Uploaded {formatDateOnly(existingDoc.uploadedAt)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={RefreshCw}
              isLoading={isBusy}
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
            >
              Replace
            </Button>
            {onRequestRemoveExisting && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                leftIcon={Trash2}
                disabled={disabled || isBusy}
                onClick={onRequestRemoveExisting}
                className="text-error hover:bg-[#FEF2F2] hover:text-error"
              >
                Remove
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Empty upload trigger */}
      {!existingDoc && !selectedFile && (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={disabled || isBusy}
          className="mt-3 w-full rounded-lg border border-dashed border-[#cbd5d0] bg-surface px-4 py-5 flex flex-col items-center justify-center text-center hover:border-primary hover:bg-mint-pale/40 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <Upload className="h-5 w-5 text-primary mb-1.5" strokeWidth={1.75} aria-hidden="true" />
          <span className="text-xs font-medium text-ink">
            {isBusy ? 'Uploading document...' : 'Click to choose a file'}
          </span>
          <span className="text-[11px] text-muted mt-0.5">PDF, JPG, JPEG, or PNG</span>
        </button>
      )}

      {isBusy && typeof uploadProgress === 'number' && (
        <div className="mt-3">
          <div className="flex items-center justify-between text-[11px] text-muted mb-1 tabular-nums">
            <span>Uploading...</span>
            <span>{uploadProgress}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-surface border border-border overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-150"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {error && (
        <p className="mt-2 text-xs text-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
