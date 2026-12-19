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
  PRODUCT_CATEGORIES,
  PRODUCT_SORT_OPTIONS,
  WARRANTY_STATUS_OPTIONS,
} from '../../utils/constants';
import {
  formatDateOnly,
  formatINR,
  formatRemainingDays,
} from '../../utils/formatters';

function DocumentAvailability({ invoice, warranty }) {
  if (!invoice && !warranty) {
    return <span className="text-xs text-muted">None</span>;
  }

  return (
    <div className="flex items-center gap-1.5">
      {invoice && (
        <span
          title={`Invoice: ${invoice.fileName}`}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-mint-pale text-primary border border-mint-soft text-[11px] font-medium"
        >
          <FileText className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
          Invoice
        </span>
      )}
      {warranty && (
        <span
          title={`Warranty: ${warranty.fileName}`}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-page text-ink border border-border text-[11px] font-medium"
        >
          <FileCheck2 className="h-3 w-3 text-primary" strokeWidth={1.75} aria-hidden="true" />
          Warranty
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
  const [warrantyStatus, setWarrantyStatus] = useState('');
  const [sort, setSort] = useState('newest');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [productToDelete, setProductToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Debounce server-side search query so typing does not fire a request on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const hasActiveFilters = Boolean(debouncedSearch || category || warrantyStatus || sort !== 'newest');

  useEffect(() => {
    let cancelled = false;

    getProducts({
      search: debouncedSearch,
      category,
      warrantyStatus,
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
  }, [debouncedSearch, category, warrantyStatus, sort, refreshKey]);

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
    setWarrantyStatus('');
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
        description="Manage your registered products, warranty coverage, and attached documents."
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
          <div className="lg:col-span-4">
            <Input
              aria-label="Search products"
              placeholder="Search by product name or brand..."
              icon={Search}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <div className="lg:col-span-3">
            <Select
              aria-label="Filter by category"
              options={[{ value: '', label: 'All Categories' }, ...PRODUCT_CATEGORIES.map((c) => ({ value: c, label: c }))]}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />
          </div>

          <div className="lg:col-span-2">
            <Select
              aria-label="Filter by warranty status"
              options={[{ value: '', label: 'All Statuses' }, ...WARRANTY_STATUS_OPTIONS]}
              value={warrantyStatus}
              onChange={(e) => setWarrantyStatus(e.target.value)}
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

      {/* States */}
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

          {/* Desktop / tablet table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-page/70 border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <th className="py-3 pl-4 pr-3">Product</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Model</th>
                  <th className="py-3 px-3">Purchased</th>
                  <th className="py-3 px-3 text-right">Price</th>
                  <th className="py-3 px-3">Expiry</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Docs</th>
                  <th className="py-3 pl-3 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70 text-sm">
                {products.map((product) => (
                  <tr
                    key={product._id}
                    className="hover:bg-page/50 transition-colors"
                  >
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
                        {formatDateOnly(product.warrantyExpiryDate)}
                      </p>
                      <p className="text-[11px] text-muted">
                        {formatRemainingDays(product.warrantyStatus, product.remainingDays)}
                      </p>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <Badge status={product.warrantyStatus} />
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <DocumentAvailability
                        invoice={product.invoiceDocument}
                        warranty={product.warrantyDocument}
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
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile card list */}
          <ul className="md:hidden divide-y divide-border/70">
            {products.map((product) => (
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
                      </p>
                    </div>
                  </Link>
                  <Badge status={product.warrantyStatus} />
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
                    <span className="text-muted">Expires: </span>
                    <span className="text-ink tabular-nums">{formatDateOnly(product.warrantyExpiryDate)}</span>
                  </div>
                  <div>
                    <span className="text-muted">Remaining: </span>
                    <span className="text-ink">{formatRemainingDays(product.warrantyStatus, product.remainingDays)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <DocumentAvailability
                    invoice={product.invoiceDocument}
                    warranty={product.warrantyDocument}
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
            ))}
          </ul>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(productToDelete)}
        title={`Delete ${productToDelete?.productName || 'product'}?`}
        description="Deleting this product will also permanently remove all associated maintenance records and uploaded documents (invoice and warranty certificate) from storage. This action cannot be undone."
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
