import { useMemo, useState } from 'react';
import { AlertCircle, CalendarCheck, HardDrive, ShieldPlus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { Input } from '../common/Input';
import { Select } from '../common/Select';
import { Button } from '../common/Button';
import { DocumentSlot } from './DocumentSlot';
import { ExtendedWarrantyFields } from './ExtendedWarrantyFields';
import {
  DEFAULT_MAX_FILE_SIZE_BYTES,
  MIN_SUPPORTED_DATE,
  PRODUCT_CATEGORIES,
} from '../../utils/constants';
import {
  addDaysToDateOnly,
  formatDateOnly,
  formatFileSize,
  previewWarrantyExpiry,
  todayDateOnlyUTC,
} from '../../utils/formatters';
import {
  validateDocumentFile,
  validateExtendedWarrantyForm,
  validateProductForm,
} from '../../utils/validators';

const INITIAL_VALUES = {
  productName: '',
  brand: '',
  category: '',
  modelNumber: '',
  serialNumber: '',
  purchaseDate: '',
  purchasePrice: '',
  warrantyDuration: '12',
  notes: '',
};

const INITIAL_EXTENDED = {
  provider: '',
  planName: '',
  purchaseDate: '',
  cost: '0',
  coverageStartDate: '',
  coverageEndDate: '',
  policyNumber: '',
  notes: '',
};

export function ProductForm({
  mode = 'add',
  initialValues,
  initialExtendedWarranty = null,
  hasSavedExtendedWarranty = false,
  existingDocuments = {},
  storageInfo = null,
  submitLabel,
  isSubmitting = false,
  serverError = '',
  documentBusy = {},
  onSubmit,
  onCancel,
  onReplaceDocument,
  onRequestRemoveDocument,
  onRequestRemoveExtendedWarranty,
}) {
  const [values, setValues] = useState(() => ({
    ...INITIAL_VALUES,
    ...initialValues,
  }));
  const [hasExtended, setHasExtended] = useState(() => Boolean(initialExtendedWarranty));
  const [extValues, setExtValues] = useState(() => ({
    ...INITIAL_EXTENDED,
    ...initialExtendedWarranty,
  }));
  const [errors, setErrors] = useState({});
  const [extErrors, setExtErrors] = useState({});
  const [selectedFiles, setSelectedFiles] = useState({
    invoice: null,
    warranty: null,
    'extended-warranty': null,
  });
  const [fileErrors, setFileErrors] = useState({
    invoice: '',
    warranty: '',
    'extended-warranty': '',
  });

  const maxFileSizeBytes = storageInfo?.maxFileSizeBytes || DEFAULT_MAX_FILE_SIZE_BYTES;
  const maxDate = useMemo(() => todayDateOnlyUTC(), []);

  const expiryPreview = useMemo(
    () => previewWarrantyExpiry(values.purchaseDate, values.warrantyDuration),
    [values.purchaseDate, values.warrantyDuration]
  );

  // Suggested extended start = day after original warranty expires (or purchase date if no original warranty)
  const suggestedExtendedStart = useMemo(() => {
    if (expiryPreview?.dateStr) {
      return addDaysToDateOnly(expiryPreview.dateStr, 1);
    }
    return values.purchaseDate || '';
  }, [expiryPreview, values.purchaseDate]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleExtChange = (event) => {
    const { name, value } = event.target;
    setExtValues((prev) => ({ ...prev, [name]: value }));
    if (extErrors[name]) {
      setExtErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleToggleExtended = (event) => {
    const checked = event.target.checked;
    // In Edit mode, removing an already-saved extended warranty requires confirmation dialog
    if (!checked && hasSavedExtendedWarranty && onRequestRemoveExtendedWarranty) {
      onRequestRemoveExtendedWarranty();
      return;
    }
    setHasExtended(checked);
    if (checked && !extValues.coverageStartDate && suggestedExtendedStart) {
      setExtValues((prev) => ({ ...prev, coverageStartDate: suggestedExtendedStart }));
    }
    if (!checked) {
      setExtErrors({});
      setSelectedFiles((prev) => ({ ...prev, 'extended-warranty': null }));
      setFileErrors((prev) => ({ ...prev, 'extended-warranty': '' }));
    }
  };

  const handleFileSelect = (type, file) => {
    const validationError = validateDocumentFile(file, maxFileSizeBytes);
    if (validationError) {
      setFileErrors((prev) => ({ ...prev, [type]: validationError }));
      return;
    }

    // Check remaining storage quota client-side when quota info is available
    if (storageInfo) {
      const replacedSize = existingDocuments[type]?.size || 0;
      const otherSelectedSize = Object.entries(selectedFiles)
        .filter(([k, f]) => k !== type && f)
        .reduce((sum, [, f]) => sum + f.size, 0);
      const projected = storageInfo.usedBytes - replacedSize + otherSelectedSize + file.size;
      if (projected > storageInfo.quotaBytes) {
        setFileErrors((prev) => ({
          ...prev,
          [type]: `Exceeds your ${formatFileSize(storageInfo.quotaBytes)} storage quota. Delete a document to free space.`,
        }));
        return;
      }
    }

    setFileErrors((prev) => ({ ...prev, [type]: '' }));

    // In Edit mode, replace immediately only for documents whose parent record already exists on server
    const canImmediateReplace =
      mode === 'edit' &&
      onReplaceDocument &&
      (type !== 'extended-warranty' || hasSavedExtendedWarranty);

    if (canImmediateReplace) {
      onReplaceDocument(type, file);
    } else {
      setSelectedFiles((prev) => ({ ...prev, [type]: file }));
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const validationErrors = validateProductForm(values);
    const nextExtErrors = hasExtended ? validateExtendedWarrantyForm(extValues) : {};

    if (Object.keys(validationErrors).length > 0 || Object.keys(nextExtErrors).length > 0) {
      setErrors(validationErrors);
      setExtErrors(nextExtErrors);
      toast.error('Please review the highlighted fields before saving.');
      return;
    }

    if (
      fileErrors.invoice ||
      fileErrors.warranty ||
      (hasExtended && fileErrors['extended-warranty'])
    ) {
      toast.error('Please resolve the document validation error before saving.');
      return;
    }

    const payload = {
      productName: values.productName.trim(),
      brand: values.brand.trim(),
      category: values.category,
      modelNumber: values.modelNumber.trim(),
      serialNumber: values.serialNumber.trim(),
      purchaseDate: values.purchaseDate,
      purchasePrice: Number(values.purchasePrice),
      warrantyDuration: Number(values.warrantyDuration),
      notes: values.notes.trim(),
    };

    if (hasExtended) {
      payload.extendedWarranty = {
        provider: extValues.provider.trim(),
        planName: extValues.planName.trim(),
        purchaseDate: extValues.purchaseDate,
        cost: Number(extValues.cost),
        coverageStartDate: extValues.coverageStartDate,
        coverageEndDate: extValues.coverageEndDate,
        policyNumber: extValues.policyNumber.trim(),
        notes: extValues.notes.trim(),
      };
    }

    onSubmit(payload, selectedFiles);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl bg-[#FEF2F2] border border-[#F8D0D0] px-4 py-3 text-sm text-error"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      )}

      {/* Section 1: Product Information */}
      <section className="bg-surface border border-border rounded-xl p-5 sm:p-6 shadow-[var(--shadow-card)]">
        <div className="mb-5">
          <h2 className="text-base font-semibold text-ink">Product Information</h2>
          <p className="text-xs text-muted mt-0.5">
            Basic details to identify your product in your library.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            label="Product Name *"
            name="productName"
            placeholder="e.g., MacBook Air M2"
            value={values.productName}
            onChange={handleChange}
            error={errors.productName}
            disabled={isSubmitting}
          />
          <Input
            label="Brand *"
            name="brand"
            placeholder="e.g., Apple"
            value={values.brand}
            onChange={handleChange}
            error={errors.brand}
            disabled={isSubmitting}
          />
          <Select
            label="Category *"
            name="category"
            placeholder="Select a category"
            options={PRODUCT_CATEGORIES}
            value={values.category}
            onChange={handleChange}
            error={errors.category}
            disabled={isSubmitting}
          />
          <Input
            label="Model Number"
            name="modelNumber"
            placeholder="e.g., A2681"
            value={values.modelNumber}
            onChange={handleChange}
            error={errors.modelNumber}
            disabled={isSubmitting}
          />
          <Input
            label="Serial Number"
            name="serialNumber"
            placeholder="Optional serial number"
            value={values.serialNumber}
            onChange={handleChange}
            error={errors.serialNumber}
            disabled={isSubmitting}
          />
        </div>
      </section>

      {/* Section 2: Purchase and Original Warranty Information */}
      <section className="bg-surface border border-border rounded-xl p-5 sm:p-6 shadow-[var(--shadow-card)]">
        <div className="mb-5">
          <h2 className="text-base font-semibold text-ink">Purchase &amp; Original Warranty</h2>
          <p className="text-xs text-muted mt-0.5">
            Enter 0 months if this product does not include a manufacturer warranty.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Input
            label="Purchase Date *"
            name="purchaseDate"
            type="date"
            min={MIN_SUPPORTED_DATE}
            max={maxDate}
            value={values.purchaseDate}
            onChange={handleChange}
            error={errors.purchaseDate}
            disabled={isSubmitting}
          />
          <Input
            label="Purchase Price (INR) *"
            name="purchasePrice"
            type="number"
            min="0"
            step="0.01"
            placeholder="e.g., 89900"
            value={values.purchasePrice}
            onChange={handleChange}
            error={errors.purchasePrice}
            disabled={isSubmitting}
          />
          <Input
            label="Warranty Duration (Months) *"
            name="warrantyDuration"
            type="number"
            min="0"
            max="240"
            step="1"
            placeholder="e.g., 12"
            value={values.warrantyDuration}
            onChange={handleChange}
            error={errors.warrantyDuration}
            disabled={isSubmitting}
          />
        </div>

        <div className="mt-4 flex items-start gap-3 rounded-lg bg-mint-pale/60 border border-mint-soft px-4 py-3">
          <CalendarCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
          <div className="text-xs leading-relaxed">
            <span className="font-medium text-ink">Estimated Original Warranty Expiry: </span>
            {expiryPreview?.isNoWarranty ? (
              <span className="text-muted">No manufacturer warranty (0 months)</span>
            ) : expiryPreview?.dateStr ? (
              <span className="font-semibold text-primary">
                {formatDateOnly(expiryPreview.dateStr)}
              </span>
            ) : (
              <span className="text-muted">
                Enter a purchase date and warranty duration to preview.
              </span>
            )}
            <p className="text-[11px] text-muted mt-0.5">
              Preview uses UTC month-end rules; the final expiry date is always calculated by the server on save.
            </p>
          </div>
        </div>
      </section>

      {/* Section 3: Optional Extended Warranty */}
      <section className="bg-surface border border-border rounded-xl p-5 sm:p-6 shadow-[var(--shadow-card)]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="h-9 w-9 rounded-lg bg-mint-pale border border-mint-soft text-primary inline-flex items-center justify-center shrink-0">
              <ShieldPlus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-ink">Extended Warranty</h2>
              <p className="text-xs text-muted mt-0.5">
                Optional extra coverage purchased from a manufacturer, retailer, or third-party provider.
              </p>
            </div>
          </div>

          {hasSavedExtendedWarranty && onRequestRemoveExtendedWarranty && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              leftIcon={Trash2}
              disabled={isSubmitting}
              onClick={onRequestRemoveExtendedWarranty}
              className="text-error hover:bg-[#FEF2F2] hover:text-error self-start sm:self-auto"
            >
              Remove
            </Button>
          )}
        </div>

        <label className="mt-4 inline-flex items-center gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={hasExtended}
            onChange={handleToggleExtended}
            disabled={isSubmitting}
            className="h-4 w-4 rounded border-border accent-primary focus:ring-2 focus:ring-primary/25"
          />
          <span className="text-sm font-medium text-ink">
            Have you purchased an extended warranty?
          </span>
        </label>

        {hasExtended && (
          <div className="mt-5 pt-5 border-t border-border/70">
            <ExtendedWarrantyFields
              values={extValues}
              errors={extErrors}
              suggestedStartDate={suggestedExtendedStart}
              disabled={isSubmitting}
              idPrefix="product-ext"
              onChange={handleExtChange}
              onUseSuggestedStart={(dateStr) => {
                setExtValues((prev) => ({ ...prev, coverageStartDate: dateStr }));
                if (extErrors.coverageStartDate) {
                  setExtErrors((prev) => ({ ...prev, coverageStartDate: '' }));
                }
              }}
              showDocumentSlot
              existingDoc={hasSavedExtendedWarranty ? existingDocuments['extended-warranty'] : null}
              selectedFile={
                hasSavedExtendedWarranty ? null : selectedFiles['extended-warranty']
              }
              fileError={fileErrors['extended-warranty']}
              maxFileSizeBytes={maxFileSizeBytes}
              documentBusy={Boolean(documentBusy['extended-warranty'])}
              onSelectFile={(file) => handleFileSelect('extended-warranty', file)}
              onClearSelected={() => {
                setSelectedFiles((prev) => ({ ...prev, 'extended-warranty': null }));
                setFileErrors((prev) => ({ ...prev, 'extended-warranty': '' }));
              }}
              onRequestRemoveDoc={
                hasSavedExtendedWarranty && onRequestRemoveDocument
                  ? () => onRequestRemoveDocument('extended-warranty')
                  : undefined
              }
            />
          </div>
        )}
      </section>

      {/* Section 4: Original Documents and Notes */}
      <section className="bg-surface border border-border rounded-xl p-5 sm:p-6 shadow-[var(--shadow-card)]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
          <div>
            <h2 className="text-base font-semibold text-ink">Documents &amp; Notes</h2>
            <p className="text-xs text-muted mt-0.5">
              {mode === 'edit'
                ? 'Document changes apply immediately and are kept separate from product field updates.'
                : 'Optional invoice and original warranty certificate uploads (saved right after creating the product).'}
            </p>
          </div>
          {storageInfo && (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted bg-page border border-border rounded-lg px-2.5 py-1 whitespace-nowrap self-start sm:self-auto tabular-nums">
              <HardDrive className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} aria-hidden="true" />
              {formatFileSize(storageInfo.usedBytes)} / {formatFileSize(storageInfo.quotaBytes)} used
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <DocumentSlot
            label="Invoice / Bill"
            description="Upload your purchase invoice or receipt."
            existingDoc={mode === 'edit' ? existingDocuments.invoice : null}
            selectedFile={mode === 'add' ? selectedFiles.invoice : null}
            error={fileErrors.invoice}
            maxFileSizeBytes={maxFileSizeBytes}
            isBusy={Boolean(documentBusy.invoice)}
            disabled={isSubmitting}
            onSelectFile={(file) => handleFileSelect('invoice', file)}
            onClearSelected={() => {
              setSelectedFiles((prev) => ({ ...prev, invoice: null }));
              setFileErrors((prev) => ({ ...prev, invoice: '' }));
            }}
            onRequestRemoveExisting={
              onRequestRemoveDocument ? () => onRequestRemoveDocument('invoice') : undefined
            }
          />

          <DocumentSlot
            label="Original Warranty Certificate"
            description="Upload the manufacturer warranty card or PDF."
            existingDoc={mode === 'edit' ? existingDocuments.warranty : null}
            selectedFile={mode === 'add' ? selectedFiles.warranty : null}
            error={fileErrors.warranty}
            maxFileSizeBytes={maxFileSizeBytes}
            isBusy={Boolean(documentBusy.warranty)}
            disabled={isSubmitting}
            onSelectFile={(file) => handleFileSelect('warranty', file)}
            onClearSelected={() => {
              setSelectedFiles((prev) => ({ ...prev, warranty: null }));
              setFileErrors((prev) => ({ ...prev, warranty: '' }));
            }}
            onRequestRemoveExisting={
              onRequestRemoveDocument ? () => onRequestRemoveDocument('warranty') : undefined
            }
          />
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="product-notes" className="block text-sm font-medium text-ink">
              Notes
            </label>
            <span className="text-xs text-muted tabular-nums">
              {values.notes.length}/1000
            </span>
          </div>
          <textarea
            id="product-notes"
            name="notes"
            rows={4}
            maxLength={1000}
            placeholder="Optional retailer details, claim contacts, or reminders..."
            value={values.notes}
            onChange={handleChange}
            disabled={isSubmitting}
            className={`w-full rounded-lg bg-surface border px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 transition-colors focus:outline-none focus:ring-2 ${
              errors.notes
                ? 'border-error focus:border-error focus:ring-error/15'
                : 'border-border hover:border-[#cbd5d0] focus:border-primary focus:ring-primary/15'
            } disabled:bg-page disabled:text-muted disabled:cursor-not-allowed`}
          />
          {errors.notes && (
            <p className="mt-1.5 text-xs text-error" role="alert">
              {errors.notes}
            </p>
          )}
        </div>
      </section>

      <div className="flex items-center justify-end gap-3 pt-1">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting}>
          {submitLabel || (mode === 'edit' ? 'Save Changes' : 'Save Product')}
        </Button>
      </div>
    </form>
  );
}
