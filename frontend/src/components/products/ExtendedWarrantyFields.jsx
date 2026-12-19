import { CalendarPlus } from 'lucide-react';
import { MIN_SUPPORTED_DATE } from '../../utils/constants';
import { Input } from '../common/Input';
import { DocumentSlot } from './DocumentSlot';
import { formatDateOnly, todayDateOnlyUTC } from '../../utils/formatters';

export function ExtendedWarrantyFields({
  values,
  errors = {},
  suggestedStartDate = '',
  disabled = false,
  idPrefix = 'ext',
  onChange,
  onUseSuggestedStart,
  // Optional document upload slot (used in ProductForm)
  showDocumentSlot = false,
  existingDoc = null,
  selectedFile = null,
  fileError = '',
  maxFileSizeBytes,
  documentBusy = false,
  documentProgress = null,
  onSelectFile,
  onClearSelected,
  onRequestRemoveDoc,
}) {
  const maxDate = todayDateOnlyUTC();

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Input
          label="Warranty Provider *"
          name="provider"
          placeholder="e.g., AppleCare+, OneAssist, Servify"
          value={values.provider}
          onChange={onChange}
          error={errors.provider}
          disabled={disabled}
        />
        <Input
          label="Warranty Plan Name"
          name="planName"
          placeholder="e.g., 2-Year Extended Protection"
          value={values.planName}
          onChange={onChange}
          error={errors.planName}
          disabled={disabled}
        />
        <Input
          label="Extended Warranty Purchase Date *"
          name="purchaseDate"
          type="date"
          min={MIN_SUPPORTED_DATE}
          max={maxDate}
          value={values.purchaseDate}
          onChange={onChange}
          error={errors.purchaseDate}
          disabled={disabled}
        />
        <Input
          label="Extended Warranty Cost (INR) *"
          name="cost"
          type="number"
          min="0"
          step="0.01"
          placeholder="e.g., 3999 (0 if free)"
          value={values.cost}
          onChange={onChange}
          error={errors.cost}
          disabled={disabled}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Input
            label="Coverage Start Date *"
            name="coverageStartDate"
            type="date"
            min={MIN_SUPPORTED_DATE}
            value={values.coverageStartDate}
            onChange={onChange}
            error={errors.coverageStartDate}
            disabled={disabled}
          />
          {suggestedStartDate && onUseSuggestedStart && values.coverageStartDate !== suggestedStartDate && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onUseSuggestedStart(suggestedStartDate)}
              className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:text-primary-hover transition-colors disabled:opacity-50"
            >
              <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
              Use suggested start ({formatDateOnly(suggestedStartDate)})
            </button>
          )}
        </div>

        <Input
          label="Coverage End Date *"
          name="coverageEndDate"
          type="date"
          min={MIN_SUPPORTED_DATE}
          value={values.coverageEndDate}
          onChange={onChange}
          error={errors.coverageEndDate}
          disabled={disabled}
        />
      </div>

      <Input
        label="Policy / Certificate Number"
        name="policyNumber"
        placeholder="Optional policy or certificate ID"
        value={values.policyNumber}
        onChange={onChange}
        error={errors.policyNumber}
        disabled={disabled}
      />

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label htmlFor={`${idPrefix}-notes`} className="block text-sm font-medium text-ink">
            Extended Warranty Notes
          </label>
          <span className="text-xs text-muted tabular-nums">
            {(values.notes || '').length}/1000
          </span>
        </div>
        <textarea
          id={`${idPrefix}-notes`}
          name="notes"
          rows={3}
          maxLength={1000}
          placeholder="Optional coverage exclusions, claim terms, or support instructions..."
          value={values.notes}
          onChange={onChange}
          disabled={disabled}
          className={`w-full rounded-lg bg-surface border px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 transition-colors focus:outline-none focus:ring-2 ${
            errors.notes
              ? 'border-error focus:border-error focus:ring-error/15'
              : 'border-border hover:border-[#cbd5d0] focus:border-primary focus:ring-primary/15'
          } disabled:bg-page disabled:text-muted`}
        />
        {errors.notes && (
          <p className="mt-1.5 text-xs text-error" role="alert">
            {errors.notes}
          </p>
        )}
      </div>

      {showDocumentSlot && (
        <DocumentSlot
          label="Extended Warranty Certificate"
          description="Optional certificate or policy PDF/image (can also be uploaded later)."
          existingDoc={existingDoc}
          selectedFile={selectedFile}
          error={fileError}
          maxFileSizeBytes={maxFileSizeBytes}
          isBusy={documentBusy}
          uploadProgress={documentProgress}
          disabled={disabled}
          onSelectFile={onSelectFile}
          onClearSelected={onClearSelected}
          onRequestRemoveExisting={onRequestRemoveDoc}
        />
      )}
    </div>
  );
}
