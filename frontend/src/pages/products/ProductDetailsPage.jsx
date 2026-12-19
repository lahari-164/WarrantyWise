import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronRight, FileText, Info, Pencil, Wrench } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getProductById,
  removeExtendedWarranty,
  upsertExtendedWarranty,
} from '../../services/productService';
import { getDashboard } from '../../services/dashboardService';
import { getErrorMessage } from '../../services/api';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { CategoryIcon } from '../../components/common/CategoryIcon';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { ErrorState } from '../../components/common/ErrorState';
import { Spinner } from '../../components/common/Loader';
import { ProductOverviewTab } from '../../components/products/ProductOverviewTab';
import { ProductDocumentsTab } from '../../components/products/ProductDocumentsTab';
import { ProductMaintenanceTab } from '../../components/products/ProductMaintenanceTab';
import { ExtendedWarrantyModal } from '../../components/products/ExtendedWarrantyModal';
import { formatDateOnly, formatINR, formatRemainingDays } from '../../utils/formatters';

const TABS = [
  { key: 'overview', label: 'Overview', icon: Info },
  { key: 'documents', label: 'Documents', icon: FileText },
  { key: 'maintenance', label: 'Maintenance History', icon: Wrench },
];

export function ProductDetailsPage() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [storageInfo, setStorageInfo] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const [extModalOpen, setExtModalOpen] = useState(false);
  const [isSavingExt, setIsSavingExt] = useState(false);
  const [extError, setExtError] = useState('');
  const [removeExtOpen, setRemoveExtOpen] = useState(false);
  const [isRemovingExt, setIsRemovingExt] = useState(false);

  useEffect(() => {
    let cancelled = false;

    Promise.all([getProductById(id), getDashboard().catch(() => null)])
      .then(([result, dashboardResult]) => {
        if (cancelled) return;
        setProduct(result.product);
        if (dashboardResult?.stats?.storage) {
          setStorageInfo(dashboardResult.stats.storage);
        }
        setError('');
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, 'Product could not be loaded.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, refreshKey]);

  const reloadProduct = useCallback(() => {
    setLoading(true);
    setError('');
    setRefreshKey((k) => k + 1);
  }, []);

  const handleSaveExtended = async (payload) => {
    setIsSavingExt(true);
    setExtError('');
    try {
      const hadExisting = Boolean(product.extendedWarranty);
      const result = await upsertExtendedWarranty(id, payload);
      setProduct(result.product);
      setExtModalOpen(false);
      toast.success(
        hadExisting ? 'Extended warranty updated.' : 'Extended warranty added.'
      );
    } catch (err) {
      setExtError(getErrorMessage(err, 'Could not save extended warranty.'));
    } finally {
      setIsSavingExt(false);
    }
  };

  const handleConfirmRemoveExtended = async () => {
    setIsRemovingExt(true);
    try {
      const result = await removeExtendedWarranty(id);
      setProduct(result.product);
      if (result.storage) setStorageInfo(result.storage);
      setRemoveExtOpen(false);
      toast.success(
        result.deletedCertificate
          ? 'Extended warranty and its certificate removed.'
          : 'Extended warranty removed.'
      );
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not remove extended warranty.'));
    } finally {
      setIsRemovingExt(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-surface border border-border rounded-xl py-20 flex flex-col items-center justify-center">
        <Spinner size="lg" />
        <p className="mt-3 text-sm text-muted">Loading product...</p>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="space-y-4">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted">
          <Link to="/products" className="hover:text-ink transition-colors">
            My Products
          </Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="text-ink font-medium">Not Found</span>
        </nav>

        <ErrorState
          title="Product not found"
          message={error || 'This product does not exist or you do not have access to view it.'}
          onRetry={reloadProduct}
        />
      </div>
    );
  }

  const docCount = [
    product.invoiceDocument,
    product.warrantyDocument,
    product.extendedWarranty?.document,
  ].filter(Boolean).length;

  const overallStatus = product.overallWarrantyStatus || product.warrantyStatus;
  const effectiveEnd = product.effectiveWarrantyEndDate || product.warrantyExpiryDate;
  const overallRemaining =
    product.overallRemainingDays !== undefined ? product.overallRemainingDays : product.remainingDays;

  const summaryItems = [
    { label: 'Purchase Date', value: formatDateOnly(product.purchaseDate) },
    { label: 'Original Expiry', value: formatDateOnly(product.warrantyExpiryDate) },
    { label: 'Effective Coverage End', value: formatDateOnly(effectiveEnd) },
    {
      label: 'Overall Remaining',
      value: formatRemainingDays(
        overallStatus,
        overallRemaining,
        product.extendedWarranty?.daysUntilStart
      ),
    },
    { label: 'Purchase Price', value: formatINR(product.purchasePrice) },
  ];

  return (
    <div className="space-y-5">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted">
        <Link to="/products" className="hover:text-ink transition-colors">
          My Products
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="text-ink font-medium truncate">{product.productName}</span>
      </nav>

      {/* Header card */}
      <section className="bg-surface border border-border rounded-xl p-5 sm:p-6 shadow-[var(--shadow-card)]">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <CategoryIcon category={product.category} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-ink">
                  {product.productName}
                </h1>
                <Badge status={overallStatus} />
                {product.extendedWarranty && (
                  <Badge variant="primary">Extended Coverage</Badge>
                )}
              </div>
              <p className="mt-1 text-sm text-muted">
                {product.brand} · {product.category}
                {product.modelNumber ? ` · Model ${product.modelNumber}` : ''}
              </p>
            </div>
          </div>

          <Link to={`/products/${product._id}/edit`} className="shrink-0">
            <Button variant="outline" leftIcon={Pencil}>
              Edit Product
            </Button>
          </Link>
        </div>

        <dl className="mt-6 pt-5 border-t border-border/70 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {summaryItems.map((item) => (
            <div key={item.label}>
              <dt className="text-xs text-muted">{item.label}</dt>
              <dd className="mt-1 text-sm font-semibold text-ink tabular-nums">{item.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Tabs */}
      <div className="border-b border-border overflow-x-auto">
        <div className="flex items-center gap-1 min-w-max" role="tablist" aria-label="Product sections">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.key)}
                className={`relative inline-flex items-center gap-2 px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive ? 'text-primary' : 'text-muted hover:text-ink'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{tab.label}</span>
                {tab.key === 'documents' && (
                  <span
                    className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[11px] tabular-nums ${
                      isActive ? 'bg-mint-pale text-primary' : 'bg-page text-muted'
                    }`}
                  >
                    {docCount}/3
                  </span>
                )}
                {isActive && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-primary rounded-full" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'overview' && (
        <ProductOverviewTab
          product={product}
          onAddExtendedWarranty={() => {
            setExtError('');
            setExtModalOpen(true);
          }}
          onEditExtendedWarranty={() => {
            setExtError('');
            setExtModalOpen(true);
          }}
          onRemoveExtendedWarranty={() => setRemoveExtOpen(true)}
        />
      )}
      {activeTab === 'documents' && (
        <ProductDocumentsTab
          product={product}
          storageInfo={storageInfo}
          onProductChange={(nextProduct, nextStorage) => {
            setProduct(nextProduct);
            if (nextStorage) setStorageInfo(nextStorage);
          }}
          onAddExtendedWarranty={() => {
            setExtError('');
            setExtModalOpen(true);
          }}
        />
      )}
      {activeTab === 'maintenance' && (
        <ProductMaintenanceTab productId={product._id} productName={product.productName} />
      )}

      <ExtendedWarrantyModal
        isOpen={extModalOpen}
        product={product}
        isSubmitting={isSavingExt}
        serverError={extError}
        onSubmit={handleSaveExtended}
        onClose={() => setExtModalOpen(false)}
      />

      <ConfirmDialog
        isOpen={removeExtOpen}
        title="Remove extended warranty?"
        description="This removes the extended warranty details and permanently deletes its attached certificate from storage. Your product and original manufacturer warranty remain unchanged."
        confirmLabel="Remove Extended Warranty"
        cancelLabel="Cancel"
        variant="danger"
        isLoading={isRemovingExt}
        onConfirm={handleConfirmRemoveExtended}
        onCancel={() => setRemoveExtOpen(false)}
      />
    </div>
  );
}
