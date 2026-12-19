import { useEffect, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { Input } from '../common/Input';
import { Select } from '../common/Select';
import { Button } from '../common/Button';
import { MIN_SUPPORTED_DATE } from '../../utils/constants';
import { todayDateOnlyUTC } from '../../utils/formatters';
import { validateMaintenanceForm } from '../../utils/validators';

function buildInitialValues(mode, initialRecord, lockedProduct) {
  if (mode === 'edit' && initialRecord) {
    return {
      productId: initialRecord.productId || '',
      status: initialRecord.status || 'upcoming',
      serviceDate: initialRecord.serviceDate || '',
      serviceCost: String(initialRecord.serviceCost ?? 0),
      nextServiceDate: initialRecord.nextServiceDate || '',
      description: initialRecord.description || '',
    };
  }
  return {
    productId: lockedProduct?.id || '',
    status: 'upcoming',
    serviceDate: todayDateOnlyUTC(),
    serviceCost: '0',
    nextServiceDate: '',
    description: '',
  };
}

function MaintenanceFormDialog({
  mode,
  initialRecord,
  products,
  lockedProduct,
  isSubmitting,
  serverError,
  onSubmit,
  onClose,
}) {
  const [values, setValues] = useState(() =>
    buildInitialValues(mode, initialRecord, lockedProduct)
  );
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isSubmitting, onClose]);

  const today = todayDateOnlyUTC();
  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = validateMaintenanceForm(values, {
      requireProduct: mode === 'add' && !lockedProduct,
    });
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const payload = {
      status: values.status,
      serviceDate: values.serviceDate,
      serviceCost: values.serviceCost === '' ? 0 : Number(values.serviceCost),
      nextServiceDate: values.nextServiceDate ? values.nextServiceDate : null,
      description: values.description.trim(),
    };

    if (mode === 'add') {
      payload.productId = lockedProduct?.id || values.productId;
    }

    onSubmit(payload);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/35 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="maintenance-modal-title"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="w-full max-w-lg bg-surface border border-border rounded-xl p-6 shadow-[var(--shadow-dropdown)] my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-5">
          <div>
            <h2 id="maintenance-modal-title" className="text-base font-semibold text-ink">
              {mode === 'edit' ? 'Edit Maintenance Record' : 'Add Maintenance Record'}
            </h2>
            <p className="text-xs text-muted mt-0.5">
              {mode === 'edit'
                ? 'Update service details, cost, status, or next service date.'
                : 'Log a completed service or schedule an upcoming maintenance task.'}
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

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {lockedProduct ? (
            <Input label="Product" value={lockedProduct.name} disabled />
          ) : mode === 'edit' ? (
            <Input
              label="Product"
              value={
                initialRecord?.product
                  ? `${initialRecord.product.productName} (${initialRecord.product.brand})`
                  : 'Associated product'
              }
              hint="A maintenance record cannot be moved to another product."
              disabled
            />
          ) : (
            <Select
              label="Product *"
              name="productId"
              placeholder="Select a product"
              options={products.map((p) => ({
                value: p._id,
                label: `${p.productName} (${p.brand})`,
              }))}
              value={values.productId}
              onChange={handleChange}
              error={errors.productId}
              disabled={isSubmitting}
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Status *"
              name="status"
              options={[
                { value: 'upcoming', label: 'Upcoming' },
                { value: 'completed', label: 'Completed' },
              ]}
              value={values.status}
              onChange={handleChange}
              error={errors.status}
              disabled={isSubmitting}
            />

            <Input
              label="Service Cost (INR)"
              name="serviceCost"
              type="number"
              min="0"
              step="0.01"
              placeholder="0"
              value={values.serviceCost}
              onChange={handleChange}
              error={errors.serviceCost}
              disabled={isSubmitting}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Service Date *"
              name="serviceDate"
              type="date"
              min={MIN_SUPPORTED_DATE}
              max={values.status === 'completed' ? today : undefined}
              value={values.serviceDate}
              onChange={handleChange}
              error={errors.serviceDate}
              disabled={isSubmitting}
            />

            <Input
              label="Next Service Date"
              name="nextServiceDate"
              type="date"
              min={MIN_SUPPORTED_DATE}
              value={values.nextServiceDate}
              onChange={handleChange}
              error={errors.nextServiceDate}
              hint="Optional follow-up date"
              disabled={isSubmitting}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="maintenance-description" className="block text-sm font-medium text-ink">
                Description *
              </label>
              <span className="text-xs text-muted tabular-nums">
                {values.description.length}/500
              </span>
            </div>
            <textarea
              id="maintenance-description"
              name="description"
              rows={3}
              maxLength={500}
              placeholder="e.g., Annual filter cleaning, battery check, or screen repair..."
              value={values.description}
              onChange={handleChange}
              disabled={isSubmitting}
              className={`w-full rounded-lg bg-surface border px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 transition-colors focus:outline-none focus:ring-2 ${
                errors.description
                  ? 'border-error focus:border-error focus:ring-error/15'
                  : 'border-border hover:border-[#cbd5d0] focus:border-primary focus:ring-primary/15'
              } disabled:bg-page disabled:text-muted`}
            />
            {errors.description && (
              <p className="mt-1.5 text-xs text-error" role="alert">
                {errors.description}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={isSubmitting}>
              {mode === 'edit' ? 'Save Changes' : 'Save Record'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function MaintenanceFormModal({
  isOpen,
  mode = 'add',
  initialRecord = null,
  products = [],
  lockedProduct = null,
  isSubmitting = false,
  serverError = '',
  onSubmit,
  onClose,
}) {
  if (!isOpen) return null;

  return (
    <MaintenanceFormDialog
      key={`${mode}-${initialRecord?._id || 'new'}-${lockedProduct?.id || 'any'}`}
      mode={mode}
      initialRecord={initialRecord}
      products={products}
      lockedProduct={lockedProduct}
      isSubmitting={isSubmitting}
      serverError={serverError}
      onSubmit={onSubmit}
      onClose={onClose}
    />
  );
}
