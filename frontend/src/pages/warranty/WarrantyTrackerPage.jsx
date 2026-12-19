import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Plus, Search, ShieldCheck } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Badge } from '../../components/common/Badge';
import { CategoryIcon } from '../../components/common/CategoryIcon';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { Spinner } from '../../components/common/Loader';
import { getProducts } from '../../services/productService';
import { getErrorMessage } from '../../services/api';
import { formatDateOnly, formatRemainingDays } from '../../utils/formatters';

const TRACKER_TABS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'expiring_soon', label: 'Expiring Soon' },
  { key: 'expired', label: 'Expired' },
  { key: 'no_warranty', label: 'No Warranty' },
];

const TRACKER_SORT_OPTIONS = [
  { value: 'expiry_asc', label: 'Expiry (soonest first)' },
  { value: 'expiry_desc', label: 'Expiry (latest first)' },
  { value: 'name_asc', label: 'Name (A–Z)' },
  { value: 'name_desc', label: 'Name (Z–A)' },
];

const VALID_TABS = new Set(TRACKER_TABS.map((t) => t.key));

export function WarrantyTrackerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('status');
  const activeTab = VALID_TABS.has(initialTab) ? initialTab : 'all';

  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('expiry_asc');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  // Load all user products ordered by backend sort so tab counts stay accurate
  useEffect(() => {
    let cancelled = false;

    getProducts({ sort })
      .then((result) => {
        if (!cancelled) {
          setProducts(result.products || []);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, 'Could not load warranty records.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sort, refreshKey]);

  const reloadProducts = useCallback(() => {
    setLoading(true);
    setError('');
    setRefreshKey((k) => k + 1);
  }, []);

  const counts = useMemo(() => {
    const next = { all: products.length, active: 0, expiring_soon: 0, expired: 0, no_warranty: 0 };
    products.forEach((p) => {
      if (next[p.warrantyStatus] !== undefined) {
        next[p.warrantyStatus] += 1;
      }
    });
    return next;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((product) => {
      if (activeTab !== 'all' && product.warrantyStatus !== activeTab) return false;
      if (!query) return true;
      return (
        product.productName.toLowerCase().includes(query) ||
        product.brand.toLowerCase().includes(query)
      );
    });
  }, [products, activeTab, search]);

  const handleTabChange = (key) => {
    const next = new URLSearchParams(searchParams);
    if (key === 'all') next.delete('status');
    else next.set('status', key);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Warranty Tracker"
        description="Track warranty status, expiration dates, and remaining coverage (expiring soon = within 30 days)."
        actions={
          <Link to="/products/new">
            <Button leftIcon={Plus}>Add Product</Button>
          </Link>
        }
      />

      {/* Status filter tabs with real backend counts */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Warranty status tabs">
        {TRACKER_TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleTabChange(tab.key)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                isActive
                  ? 'bg-primary text-white border-primary'
                  : 'bg-surface text-ink border-border hover:bg-page'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[11px] tabular-nums ${
                  isActive ? 'bg-white/20 text-white' : 'bg-page text-muted'
                }`}
              >
                {counts[tab.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & sort */}
      <div className="bg-surface border border-border rounded-xl p-4 shadow-[var(--shadow-card)] flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <Input
            aria-label="Search warranties"
            placeholder="Filter by product name or brand..."
            icon={Search}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="sm:w-56">
          <Select
            aria-label="Sort warranties"
            options={TRACKER_SORT_OPTIONS}
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="bg-surface border border-border rounded-xl py-16 flex flex-col items-center justify-center">
          <Spinner size="lg" />
          <p className="mt-3 text-sm text-muted">Loading warranty tracker...</p>
        </div>
      ) : error ? (
        <ErrorState title="Unable to load warranty tracker" message={error} onRetry={reloadProducts} />
      ) : products.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No products to track yet"
          description="Add a product with its purchase date and warranty duration to automatically track coverage."
          action={
            <Link to="/products/new">
              <Button leftIcon={Plus}>Add Product</Button>
            </Link>
          }
        />
      ) : filteredProducts.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No products in this view"
          description="There are no products matching the selected warranty status and search text."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setSearch('');
                handleTabChange('all');
              }}
            >
              Show All Warranties
            </Button>
          }
        />
      ) : (
        <div className="bg-surface border border-border rounded-xl shadow-[var(--shadow-card)] overflow-hidden">
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-page/70 border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <th className="py-3 pl-4 pr-3">Product</th>
                  <th className="py-3 px-3">Brand</th>
                  <th className="py-3 px-3">Expiration Date</th>
                  <th className="py-3 px-3">Remaining</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 pr-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70 text-sm">
                {filteredProducts.map((product) => (
                  <tr key={product._id} className="hover:bg-page/50 transition-colors">
                    <td className="py-3.5 pl-4 pr-3">
                      <Link
                        to={`/products/${product._id}`}
                        className="flex items-center gap-3 group"
                      >
                        <CategoryIcon category={product.category} size="sm" />
                        <span className="font-medium text-ink group-hover:text-primary transition-colors">
                          {product.productName}
                        </span>
                      </Link>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-muted">{product.brand}</td>
                    <td className="py-3.5 px-3 text-xs text-ink tabular-nums whitespace-nowrap">
                      {formatDateOnly(product.warrantyExpiryDate)}
                    </td>
                    <td className="py-3.5 px-3 text-xs font-medium text-ink tabular-nums whitespace-nowrap">
                      {formatRemainingDays(product.warrantyStatus, product.remainingDays)}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <Badge status={product.warrantyStatus} />
                    </td>
                    <td className="py-3.5 pl-3 pr-4 text-right whitespace-nowrap">
                      <Link
                        to={`/products/${product._id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary-hover transition-colors"
                      >
                        View Details
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="sm:hidden divide-y divide-border/70">
            {filteredProducts.map((product) => (
              <li key={product._id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <CategoryIcon category={product.category} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink truncate">{product.productName}</p>
                      <p className="text-xs text-muted truncate">{product.brand}</p>
                    </div>
                  </div>
                  <Badge status={product.warrantyStatus} />
                </div>
                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="text-muted tabular-nums">
                    Expires {formatDateOnly(product.warrantyExpiryDate)} ·{' '}
                    {formatRemainingDays(product.warrantyStatus, product.remainingDays)}
                  </span>
                  <Link
                    to={`/products/${product._id}`}
                    className="font-medium text-primary shrink-0 ml-2"
                  >
                    Details
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
