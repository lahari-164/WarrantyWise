import { formatDateOnly, formatINR, formatRemainingDays } from '../../utils/formatters';

function DetailItem({ label, value }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd className="mt-1 text-sm font-medium text-ink break-words">{value || '—'}</dd>
    </div>
  );
}

export function ProductOverviewTab({ product }) {
  return (
    <div className="space-y-5">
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
          <DetailItem
            label="Warranty Duration"
            value={
              product.warrantyDuration === 0
                ? 'No warranty'
                : `${product.warrantyDuration} month${product.warrantyDuration === 1 ? '' : 's'}`
            }
          />
          <DetailItem label="Warranty Expires" value={formatDateOnly(product.warrantyExpiryDate)} />
          <DetailItem
            label="Remaining Warranty"
            value={formatRemainingDays(product.warrantyStatus, product.remainingDays)}
          />
          <DetailItem label="Added On" value={formatDateOnly(product.createdAt)} />
          <DetailItem label="Last Updated" value={formatDateOnly(product.updatedAt)} />
        </dl>
      </section>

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
