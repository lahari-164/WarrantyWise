import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Eye,
  FileCheck2,
  FileText,
  Package,
  Pencil,
  Plus,
  Search,
  SearchX,
  ShieldPlus,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Badge } from '../../components/common/Badge';
import { CategoryIcon } from '../../components/common/CategoryIcon';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { Spinner } from '../../components/common/Loader';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { deleteProduct, getProducts } from '../../services/productService';
import { getErrorMessage } from '../../services/api';
import {
  OVERALL_STATUS_OPTIONS,
  PRODUCT_CATEGORIES,
  PRODUCT_SORT_OPTIONS,
} from '../../utils/constants';
import {
  formatDateOnly,
  formatINR,
  formatRemainingDays,
} from '../../utils/formatters';

function DocumentAvailability({ invoice, warranty, extendedCert }) {
  if (!invoice && !warranty && !extendedCert) {
    return <span className="text-xs text-muted">None</span>;
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      {invoice && (
        <span
          title={`Invoice: ${invoice.fileName}`}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-mint-pale text-primary border border-mint-soft text-[11px] font-medium"
        >
          <FileText className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
          Inv
        </span>
      )}
      {warranty && (
        <span
          title={`Original Warranty: ${warranty.fileName}`}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-page text-ink border border-border text-[11px] font-medium"
        >
          <FileCheck2 className="h-3 w-3 text-primary" strokeWidth={1.75} aria-hidden="true" />
          Orig
        </span>
      )}
      {extendedCert && (
        <span
          title={`Extended Warranty: ${extendedCert.fileName}`}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#EFF6FF] text-[#2F6B8F] border border-[#CFE0EC] text-[11px] font-medium"
        >
          <ShieldPlus className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
          Ext
        </span>
      )}
    </div>
  );
}

export function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('');
  const [overallStatus, setOverallStatus] = useState('');
  const [hasExtendedFilter, setHasExtendedFilter] = useState('');
  const [sort, setSort] = useState('newest');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [productToDelete, setProductToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const hasActiveFilters = Boolean(
    debouncedSearch || category || overallStatus || hasExtendedFilter || sort !== 'newest'
  );

  useEffect(() => {
    let cancelled = false;

    getProducts({
      search: debouncedSearch,
      category,
      overallStatus,
      hasExtendedWarranty: hasExtendedFilter,
      sort,
    })
      .then((result) => {
        if (!cancelled) {
          setProducts(result.products || []);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, 'Could not load your products.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, category, overallStatus, hasExtendedFilter, sort, refreshKey]);

  const reloadProducts = useCallback(() => {
    setLoading(true);
    setError('');
    setRefreshKey((k) => k + 1);
  }, []);

  const handleClearFilters = () => {
    setLoading(true);
    setSearchInput('');
    setDebouncedSearch('');
    setCategory('');
    setOverallStatus('');
    setHasExtendedFilter('');
    setSort('newest');
  };

  const handleConfirmDelete = async () => {
    if (!productToDelete) return;
    setIsDeleting(true);
    try {
      const result = await deleteProduct(productToDelete._id);
      const removedDocs = result?.deletedDocuments || 0;
      const removedMaint = result?.deletedMaintenanceRecords || 0;
      const extras = [];
      if (removedDocs > 0) extras.push(`${removedDocs} document${removedDocs === 1 ? '' : 's'}`);
      if (removedMaint > 0) extras.push(`${removedMaint} maintenance record${removedMaint === 1 ? '' : 's'}`);
      toast.success(
        extras.length > 0
          ? `Deleted ${productToDelete.productName} and ${extras.join(', ')}.`
          : `Deleted ${productToDelete.productName}.`
      );
      setProductToDelete(null);
      reloadProducts();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete product.'));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Products"
        description="Manage your registered products, overall warranty coverage, and attached documents."
        actions={
          <Link to="/products/new">
            <Button leftIcon={Plus}>Add Product</Button>
          </Link>
        }
      />

      {/* Search, filter, and sort toolbar */}
      <section
        aria-label="Filter products"
        className="bg-surface border border-border rounded-xl p-4 shadow-[var(--shadow-card)]"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-3">
            <Input
              aria-label="Search products"
              placeholder="Search name or brand..."
              icon={Search}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <div className="lg:col-span-2">
            <Select
              aria-label="Filter by category"
              options={[
                { value: '', label: 'All Categories' },
                ...PRODUCT_CATEGORIES.map((c) => ({ value: c, label: c })),
              ]}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />
          </div>

          <div className="lg:col-span-2">
            <Select
              aria-label="Filter by overall coverage status"
              options={[{ value: '', label: 'All Coverage' }, ...OVERALL_STATUS_OPTIONS]}
              value={overallStatus}
              onChange={(e) => setOverallStatus(e.target.value)}
            />
          </div>

          <div className="lg:col-span-2">
            <Select
              aria-label="Filter by extended warranty"
              options={[
                { value: '', label: 'All Warranties' },
                { value: 'true', label: 'With Extended' },
                { value: 'false', label: 'Original Only' },
              ]}
              value={hasExtendedFilter}
              onChange={(e) => setHasExtendedFilter(e.target.value)}
            />
          </div>

          <div className="lg:col-span-3 flex items-center gap-2">
            <Select
              aria-label="Sort products"
              options={PRODUCT_SORT_OPTIONS}
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            />
            {hasActiveFilters && (
              <Button
                variant="outline"
                size="md"
                onClick={handleClearFilters}
                leftIcon={X}
                className="shrink-0"
                title="Clear all filters"
              >
                Clear
              </Button>
            )}
          </div>
        </div>
      </section>

      {loading ? (
        <div className="bg-surface border border-border rounded-xl py-16 flex flex-col items-center justify-center">
          <Spinner size="lg" />
          <p className="mt-3 text-sm text-muted">Loading products...</p>
        </div>
      ) : error ? (
        <ErrorState title="Unable to load products" message={error} onRetry={reloadProducts} />
      ) : products.length === 0 ? (
        hasActiveFilters ? (
          <EmptyState
            icon={SearchX}
            title="No matching products"
            description="No products match your current search or filter settings. Try adjusting or clearing your filters."
            action={
              <Button variant="outline" onClick={handleClearFilters}>
                Clear Filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={Package}
            title="No products yet"
            description="Register your first product to start tracking warranties, invoices, and maintenance records."
            action={
              <Link to="/products/new">
                <Button leftIcon={Plus}>Add Your First Product</Button>
              </Link>
            }
          />
        )
      ) : (
        <div className="bg-surface border border-border rounded-xl shadow-[var(--shadow-card)] overflow-hidden">
          <div className="px-4 py-3 border-b border-border/70 flex items-center justify-between">
            <p className="text-xs font-medium text-muted">
              Showing <span className="text-ink font-semibold tabular-nums">{products.length}</span>{' '}
              {products.length === 1 ? 'product' : 'products'}
            </p>
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-page/70 border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <th className="py-3 pl-4 pr-3">Product</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Model</th>
                  <th className="py-3 px-3">Purchased</th>
                  <th className="py-3 px-3 text-right">Price</th>
                  <th className="py-3 px-3">Coverage Ends</th>
                  <th className="py-3 px-3">Overall Status</th>
                  <th className="py-3 px-3">Docs</th>
                  <th className="py-3 pl-3 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70 text-sm">
                {products.map((product) => {
                  const status = product.overallWarrantyStatus || product.warrantyStatus;
                  const effectiveEnd = product.effectiveWarrantyEndDate || product.warrantyExpiryDate;
                  const remaining =
                    product.overallRemainingDays !== undefined
                      ? product.overallRemainingDays
                      : product.remainingDays;

                  return (
                    <tr key={product._id} className="hover:bg-page/50 transition-colors">
                      <td className="py-3.5 pl-4 pr-3 min-w-[210px]">
                        <Link
                          to={`/products/${product._id}`}
                          className="flex items-center gap-3 group"
                        >
                          <CategoryIcon category={product.category} size="sm" />
                          <div className="min-w-0">
                            <p className="font-medium text-ink group-hover:text-primary transition-colors truncate max-w-[200px]">
                              {product.productName}
                            </p>
                            <p className="text-xs text-muted truncate max-w-[200px]">
                              {product.brand}
                              {product.extendedWarranty && (
                                <span className="ml-1.5 text-[11px] font-medium text-[#2F6B8F]">
                                  · +Ext
                                </span>
                              )}
                            </p>
                          </div>
                        </Link>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-muted whitespace-nowrap">
                        {product.category}
                      </td>
                      <td className="py-3.5 px-3 text-xs text-muted whitespace-nowrap">
                        {product.modelNumber || '—'}
                      </td>
                      <td className="py-3.5 px-3 text-xs text-ink whitespace-nowrap tabular-nums">
                        {formatDateOnly(product.purchaseDate)}
                      </td>
                      <td className="py-3.5 px-3 text-xs font-medium text-ink text-right whitespace-nowrap tabular-nums">
                        {formatINR(product.purchasePrice)}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <p className="text-xs text-ink tabular-nums">
                          {formatDateOnly(effectiveEnd)}
                        </p>
                        <p className="text-[11px] text-muted">
                          {formatRemainingDays(
                            status,
                            remaining,
                            product.extendedWarranty?.daysUntilStart
                          )}
                        </p>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <Badge status={status} />
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <DocumentAvailability
                          invoice={product.invoiceDocument}
                          warranty={product.warrantyDocument}
                          extendedCert={product.extendedWarranty?.document}
                        />
                      </td>
                      <td className="py-3.5 pl-3 pr-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            to={`/products/${product._id}`}
                            aria-label={`View ${product.productName}`}
                            title="View Details"
                            className="p-1.5 rounded-lg text-muted hover:text-primary hover:bg-mint-pale transition-colors"
                          >
                            <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          </Link>
                          <Link
                            to={`/products/${product._id}/edit`}
                            aria-label={`Edit ${product.productName}`}
                            title="Edit Product"
                            className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-page transition-colors"
                          >
                            <Pencil className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setProductToDelete(product)}
                            aria-label={`Delete ${product.productName}`}
                            title="Delete Product"
                            className="p-1.5 rounded-lg text-muted hover:text-error hover:bg-[#FEF2F2] transition-colors"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="md:hidden divide-y divide-border/70">
            {products.map((product) => {
              const status = product.overallWarrantyStatus || product.warrantyStatus;
              const effectiveEnd = product.effectiveWarrantyEndDate || product.warrantyExpiryDate;
              const remaining =
                product.overallRemainingDays !== undefined
                  ? product.overallRemainingDays
                  : product.remainingDays;

              return (
                <li key={product._id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      to={`/products/${product._id}`}
                      className="flex items-center gap-3 min-w-0"
                    >
                      <CategoryIcon category={product.category} size="md" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">
                          {product.productName}
                        </p>
                        <p className="text-xs text-muted truncate">
                          {product.brand} · {product.category}
                          {product.extendedWarranty ? ' · +Ext' : ''}
                        </p>
                      </div>
                    </Link>
                    <Badge status={status} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-muted">Purchased: </span>
                      <span className="text-ink tabular-nums">{formatDateOnly(product.purchaseDate)}</span>
                    </div>
                    <div>
                      <span className="text-muted">Price: </span>
                      <span className="font-medium text-ink tabular-nums">{formatINR(product.purchasePrice)}</span>
                    </div>
                    <div>
                      <span className="text-muted">Coverage Ends: </span>
                      <span className="text-ink tabular-nums">{formatDateOnly(effectiveEnd)}</span>
                    </div>
                    <div>
                      <span className="text-muted">Remaining: </span>
                      <span className="text-ink">
                        {formatRemainingDays(status, remaining, product.extendedWarranty?.daysUntilStart)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <DocumentAvailability
                      invoice={product.invoiceDocument}
                      warranty={product.warrantyDocument}
                      extendedCert={product.extendedWarranty?.document}
                    />
                    <div className="inline-flex items-center gap-1">
                      <Link
                        to={`/products/${product._id}`}
                        aria-label={`View ${product.productName}`}
                        className="p-1.5 rounded-lg text-muted hover:text-primary hover:bg-mint-pale"
                      >
                        <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                      <Link
                        to={`/products/${product._id}/edit`}
                        aria-label={`Edit ${product.productName}`}
                        className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-page"
                      >
                        <Pencil className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setProductToDelete(product)}
                        aria-label={`Delete ${product.productName}`}
                        className="p-1.5 rounded-lg text-muted hover:text-error hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(productToDelete)}
        title={`Delete ${productToDelete?.productName || 'product'}?`}
        description="Deleting this product will also permanently remove all associated maintenance records and uploaded documents (invoice, original warranty certificate, and extended warranty certificate) from storage. This action cannot be undone."
        confirmLabel="Delete Product"
        cancelLabel="Cancel"
        variant="danger"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setProductToDelete(null)}
      />
    </div>
  );
}
