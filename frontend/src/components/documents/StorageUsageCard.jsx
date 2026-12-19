import { HardDrive } from 'lucide-react';
import { formatFileSize } from '../../utils/formatters';

export function StorageUsageCard({ storage, className = '' }) {
  if (!storage) return null;

  const usedPercent = Math.min(100, storage.usedPercent || 0);
  const isNearLimit = usedPercent >= 90;

  return (
    <div
      className={`bg-surface border border-border rounded-xl p-4 sm:p-5 shadow-[var(--shadow-card)] ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5">
          <span className="h-9 w-9 rounded-lg bg-mint-pale border border-mint-soft text-primary inline-flex items-center justify-center shrink-0">
            <HardDrive className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-ink">Document Storage</h2>
            <p className="text-xs text-muted tabular-nums">
              {storage.documentCount} file{storage.documentCount === 1 ? '' : 's'} · Max{' '}
              {formatFileSize(storage.maxFileSizeBytes)} per file
            </p>
          </div>
        </div>
        <div className="text-xs sm:text-right tabular-nums">
          <p className="font-semibold text-ink">
            {formatFileSize(storage.usedBytes)} of {formatFileSize(storage.quotaBytes)} used
          </p>
          <p className={`text-[11px] ${isNearLimit ? 'text-error' : 'text-muted'}`}>
            {formatFileSize(storage.remainingBytes)} remaining ({usedPercent}%)
          </p>
        </div>
      </div>

      <div className="h-2 w-full rounded-full bg-page border border-border/80 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isNearLimit ? 'bg-error' : 'bg-primary'
          }`}
          style={{ width: `${usedPercent}%` }}
        />
      </div>
    </div>
  );
}
