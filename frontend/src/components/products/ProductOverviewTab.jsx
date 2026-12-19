import { AlertTriangle, Pencil, Plus, ShieldCheck, ShieldPlus, Trash2 } from 'lucide-react';
import { formatDateOnly, formatINR, formatRemainingDays } from '../../utils/formatters';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';

function DetailItem({ label, value }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd className="mt-1 text-sm font-medium text-ink break-words">{value || '—'}</dd>
    </div>
  );
}

export function ProductOverviewTab({
  product,
  onAddExtendedWarranty,
  onEditExtendedWarranty,
  onRemoveExtendedWarranty,
}) {
  const ext = product.extendedWarranty;

  return (
    <div className="space-y-5">
      {/* Coverage Gap Warning Banner */}
      {product.hasCoverageGap && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl bg-[#FEF2F2] border border-[#F8D0D0] px-4 py-3.5 text-sm"
        >
          <AlertTriangle className="h-4 w-4 text-error shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
          <div className="text-xs leading-relaxed">
            <p className="font-semibold text-error">
              Coverage gap detected ({product.coverageGapDays} day{product.coverageGapDays === 1 ? '' : 's'})
            </p>
            <p className="text-ink mt-0.5">
              This product is uncovered from{' '}
              <span className="font-medium tabular-nums">{formatDateOnly(product.coverageGapStart)}</span> to{' '}
              <span className="font-medium tabular-nums">{formatDateOnly(product.coverageGapEnd)}</span>.
              {product.nextCoverageStartDate && (
                <>
                  {' '}Coverage resumes on{' '}
                  <span className="font-medium tabular-nums">{formatDateOnly(product.nextCoverageStartDate)}</span>.
                </>
              )}
            </p>
          </div>
        </div>
      )}

      {/* Product Details */}
      <section className="bg-surface border border-border rounded-xl p-5 sm:p-6 shadow-[var(--shadow-card)]">
        <h2 className="text-sm font-semibold text-ink mb-4">Product Details</h2>
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5">
          <DetailItem label="Product Name" value={product.productName} />
          <DetailItem label="Brand" value={product.brand} />
          <DetailItem label="Category" value={product.category} />
          <DetailItem label="Model Number" value={product.modelNumber} />
          <DetailItem label="Serial Number" value={product.serialNumber} />
          <DetailItem label="Purchase Price" value={formatINR(product.purchasePrice)} />
          <DetailItem label="Purchase Date" value={formatDateOnly(product.purchaseDate)} />
          <DetailItem label="Added On" value={formatDateOnly(product.createdAt)} />
          <DetailItem label="Last Updated" value={formatDateOnly(product.updatedAt)} />
        </dl>
      </section>

      {/* Warranty Sections: Original & Extended side-by-side on large screens */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-surface border border-border rounded-xl p-5 sm:p-6 shadow-[var(--shadow-card)]">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-lg bg-mint-pale border border-mint-soft text-primary inline-flex items-center justify-center shrink-0">
                <ShieldCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <h2 className="text-sm font-semibold text-ink">Original Manufacturer Warranty</h2>
            </div>
            <Badge status={product.warrantyStatus} />
          </div>

          <dl className="grid grid-cols-2 gap-x-5 gap-y-4">
            <DetailItem
              label="Duration"
              value={
                product.warrantyDuration === 0
                  ? 'No warranty'
                  : `${product.warrantyDuration} month${product.warrantyDuration === 1 ? '' : 's'}`
              }
            />
            <DetailItem
              label="Remaining"
              value={formatRemainingDays(product.warrantyStatus, product.remainingDays)}
            />
            <DetailItem
              label="Coverage Start"
              value={product.warrantyDuration === 0 ? '—' : formatDateOnly(product.purchaseDate)}
            />
            <DetailItem
              label="Coverage Expiry"
              value={formatDateOnly(product.warrantyExpiryDate)}
            />
          </dl>
        </section>

        <section className="bg-surface border border-border rounded-xl p-5 sm:p-6 shadow-[var(--shadow-card)] flex flex-col">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-lg bg-mint-pale border border-mint-soft text-primary inline-flex items-center justify-center shrink-0">
                <ShieldPlus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <h2 className="text-sm font-semibold text-ink">Extended Warranty</h2>
            </div>
            <Badge status={product.extendedWarrantyStatus || 'not_purchased'} />
          </div>

          {!ext ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center rounded-lg border border-dashed border-border bg-page/50 px-4 py-7">
              <p className="text-xs font-medium text-ink">No extended warranty added</p>
              <p className="text-[11px] text-muted mt-1 max-w-xs">
                Purchased extra protection from a manufacturer, retailer, or third-party provider? Add it here.
              </p>
              {onAddExtendedWarranty && (
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={Plus}
                  className="mt-4"
                  onClick={onAddExtendedWarranty}
                >
                  Add Extended Warranty
                </Button>
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-between gap-4">
              <dl className="grid grid-cols-2 gap-x-5 gap-y-4">
                <DetailItem label="Provider" value={ext.provider} />
                <DetailItem label="Plan Name" value={ext.planName} />
                <DetailItem label="Purchase Date" value={formatDateOnly(ext.purchaseDate)} />
                <DetailItem
                  label="Cost"
                  value={ext.cost === 0 ? 'Free (₹0)' : formatINR(ext.cost)}
                />
                <DetailItem label="Coverage Start" value={formatDateOnly(ext.coverageStartDate)} />
                <DetailItem label="Coverage End" value={formatDateOnly(ext.coverageEndDate)} />
                <DetailItem
                  label="Remaining / Status"
                  value={formatRemainingDays(ext.status, ext.remainingDays, ext.daysUntilStart)}
                />
                <DetailItem label="Policy Number" value={ext.policyNumber} />
              </dl>

              {ext.notes && (
                <div className="pt-3 border-t border-border/70">
                  <p className="text-xs font-medium text-muted">Extended Warranty Notes</p>
                  <p className="text-xs text-ink mt-1 whitespace-pre-line leading-relaxed">
                    {ext.notes}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/70">
                {onEditExtendedWarranty && (
                  <Button size="sm" variant="outline" leftIcon={Pencil} onClick={onEditExtendedWarranty}>
                    Edit Extended Warranty
                  </Button>
                )}
                {onRemoveExtendedWarranty && (
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={Trash2}
                    onClick={onRemoveExtendedWarranty}
                    className="text-error hover:bg-[#FEF2F2] hover:text-error"
                  >
                    Remove
                  </Button>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Product Notes */}
      <section className="bg-surface border border-border rounded-xl p-5 sm:p-6 shadow-[var(--shadow-card)]">
        <h2 className="text-sm font-semibold text-ink mb-2">Notes</h2>
        {product.notes ? (
          <p className="text-sm text-ink whitespace-pre-line leading-relaxed">{product.notes}</p>
        ) : (
          <p className="text-sm text-muted">No notes added for this product.</p>
        )}
      </section>
    </div>
  );
}
