import { useEffect, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { Button } from '../common/Button';
import { ExtendedWarrantyFields } from './ExtendedWarrantyFields';
import { addDaysToDateOnly, todayDateOnlyUTC } from '../../utils/formatters';
import { validateExtendedWarrantyForm } from '../../utils/validators';

function buildInitial(existing, suggestedStart) {
  if (existing) {
    return {
      provider: existing.provider || '',
      planName: existing.planName || '',
      purchaseDate: existing.purchaseDate || '',
      cost: String(existing.cost ?? 0),
      coverageStartDate: existing.coverageStartDate || '',
      coverageEndDate: existing.coverageEndDate || '',
      policyNumber: existing.policyNumber || '',
      notes: existing.notes || '',
    };
  }
  return {
    provider: '',
    planName: '',
    purchaseDate: todayDateOnlyUTC(),
    cost: '0',
    coverageStartDate: suggestedStart || '',
    coverageEndDate: '',
    policyNumber: '',
    notes: '',
  };
}

function ExtendedWarrantyDialog({
  product,
  isSubmitting,
  serverError,
  onSubmit,
  onClose,
}) {
  const existing = product?.extendedWarranty || null;
  const suggestedStart = product?.warrantyExpiryDate
    ? addDaysToDateOnly(product.warrantyExpiryDate, 1)
    : product?.purchaseDate || '';

  const [values, setValues] = useState(() => buildInitial(existing, suggestedStart));
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isSubmitting, onClose]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = validateExtendedWarrantyForm(values);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSubmit({
      provider: values.provider.trim(),
      planName: values.planName.trim(),
      purchaseDate: values.purchaseDate,
      cost: Number(values.cost),
      coverageStartDate: values.coverageStartDate,
      coverageEndDate: values.coverageEndDate,
      policyNumber: values.policyNumber.trim(),
      notes: values.notes.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/35 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ext-warranty-modal-title"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="w-full max-w-2xl bg-surface border border-border rounded-xl p-6 shadow-[var(--shadow-dropdown)] my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-5">
          <div>
            <h2 id="ext-warranty-modal-title" className="text-base font-semibold text-ink">
              {existing ? 'Edit Extended Warranty' : 'Add Extended Warranty'}
            </h2>
            <p className="text-xs text-muted mt-0.5">
              {product?.productName} · Manage separate extended coverage dates and cost.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal"
            className="p-1 rounded-md text-muted hover:text-ink hover:bg-page"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {serverError && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-lg bg-[#FEF2F2] border border-[#F8D0D0] px-3 py-2.5 text-xs text-error"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <ExtendedWarrantyFields
            values={values}
            errors={errors}
            suggestedStartDate={suggestedStart}
            disabled={isSubmitting}
            idPrefix="modal-ext"
            onChange={handleChange}
            onUseSuggestedStart={(dateStr) => {
              setValues((prev) => ({ ...prev, coverageStartDate: dateStr }));
              if (errors.coverageStartDate) {
                setErrors((prev) => ({ ...prev, coverageStartDate: '' }));
              }
            }}
          />

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border/70">
            <Button variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={isSubmitting}>
              {existing ? 'Save Changes' : 'Save Extended Warranty'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ExtendedWarrantyModal({
  isOpen,
  product,
  isSubmitting = false,
  serverError = '',
  onSubmit,
  onClose,
}) {
  if (!isOpen || !product) return null;

  return (
    <ExtendedWarrantyDialog
      key={`${product._id}-${product.extendedWarranty ? 'edit' : 'add'}`}
      product={product}
      isSubmitting={isSubmitting}
      serverError={serverError}
      onSubmit={onSubmit}
      onClose={onClose}
    />
  );
}
