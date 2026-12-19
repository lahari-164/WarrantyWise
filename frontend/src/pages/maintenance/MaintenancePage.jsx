import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Clock, IndianRupee, Pencil, Plus, Trash2, Wrench } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  createMaintenance,
  deleteMaintenance,
  getMaintenanceRecords,
  updateMaintenance,
} from '../../services/maintenanceService';
import { getProducts } from '../../services/productService';
import { getErrorMessage } from '../../services/api';
import { formatDateOnly, formatDaysUntil, formatINR } from '../../utils/formatters';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { Select } from '../../components/common/Select';
import { Badge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { Spinner } from '../../components/common/Loader';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { MaintenanceFormModal } from '../../components/maintenance/MaintenanceFormModal';

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
  { key: 'overdue', label: 'Overdue' },
];

export function MaintenancePage() {
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState('');
  const [productsRefreshKey, setProductsRefreshKey] = useState(0);
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState(null);
  const [statusTab, setStatusTab] = useState('all');
  const [productFilter, setProductFilter] = useState('');
  const [sort, setSort] = useState('date_desc');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [recordToDelete, setRecordToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Load user products for filter and Add Maintenance dropdown
  useEffect(() => {
    let cancelled = false;
    getProducts({ sort: 'name_asc' })
      .then((res) => {
        if (!cancelled) {
          setProducts(res.products || []);
          setProductsError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setProductsError(getErrorMessage(err, 'Could not load your products.'));
        }
      })
      .finally(() => {
        if (!cancelled) setProductsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [productsRefreshKey]);

  const retryProducts = useCallback(() => {
    setProductsError('');
    setProductsLoading(true);
    setProductsRefreshKey((key) => key + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const params = { sort };
    if (productFilter) params.productId = productFilter;
    if (statusTab === 'upcoming' || statusTab === 'completed') {
      params.status = statusTab;
    } else if (statusTab === 'overdue') {
      params.overdue = 'true';
    }

    getMaintenanceRecords(params)
      .then((res) => {
        if (cancelled) return;
        setRecords(res.records || []);
        setSummary(res.summary || null);
        setError('');
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, 'Could not load maintenance records.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [statusTab, productFilter, sort, refreshKey]);

  const reloadRecords = useCallback(() => {
    setLoading(true);
    setError('');
    setRefreshKey((k) => k + 1);
  }, []);

  const openAdd = () => {
    setEditingRecord(null);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (record) => {
    setEditingRecord(record);
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (payload) => {
    setIsSaving(true);
    setFormError('');
    try {
      if (editingRecord) {
        await updateMaintenance(editingRecord._id, payload);
        toast.success('Maintenance record updated.');
      } else {
        await createMaintenance(payload);
        toast.success('Maintenance record added.');
      }
      setModalOpen(false);
      reloadRecords();
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not save maintenance record.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!recordToDelete) return;
    setIsDeleting(true);
    try {
      await deleteMaintenance(recordToDelete._id);
      toast.success('Maintenance record deleted.');
      setRecordToDelete(null);
      reloadRecords();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete maintenance record.'));
    } finally {
      setIsDeleting(false);
    }
  };

  const hasFilters = statusTab !== 'all' || Boolean(productFilter);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Maintenance"
        description="Log completed services, schedule upcoming maintenance, and track repair costs."
        actions={
          <Button
            leftIcon={Plus}
            onClick={openAdd}
            disabled={productsLoading || Boolean(productsError) || products.length === 0}
            title={
              productsError
                ? 'Retry loading products before adding maintenance'
                : productsLoading || products.length === 0
                  ? 'Add a product first to log maintenance'
                  : undefined
            }
          >
            Add Maintenance
          </Button>
        }
      />

      {productsError && (
        <ErrorState
          title="Unable to load products"
          message={productsError}
          retryLabel="Retry loading products"
          onRetry={retryProducts}
        />
      )}

      {/* Summary strip computed by the backend for the active filter */}
      {summary && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4" aria-label="Maintenance summary">
          <div className="bg-surface border border-border rounded-xl p-4 shadow-[var(--shadow-card)] flex items-center gap-3">
            <span className="h-9 w-9 rounded-lg bg-mint-pale border border-mint-soft text-primary inline-flex items-center justify-center shrink-0">
              <IndianRupee className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs text-muted">Completed Expenses</p>
              <p className="text-lg font-semibold text-ink tabular-nums truncate">
                {formatINR(summary.totalCompletedExpense)}
              </p>
            </div>
          </div>

          <div className="bg-surface border border-border rounded-xl p-4 shadow-[var(--shadow-card)] flex items-center gap-3">
            <span className="h-9 w-9 rounded-lg bg-mint-pale border border-mint-soft text-success inline-flex items-center justify-center shrink-0">
              <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs text-muted">Completed</p>
              <p className="text-lg font-semibold text-ink tabular-nums">{summary.completedCount}</p>
            </div>
          </div>

          <div className="bg-surface border border-border rounded-xl p-4 shadow-[var(--shadow-card)] flex items-center gap-3">
            <span className="h-9 w-9 rounded-lg bg-page border border-border text-primary inline-flex items-center justify-center shrink-0">
              <Clock className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs text-muted">Upcoming</p>
              <p className="text-lg font-semibold text-ink tabular-nums">{summary.upcomingCount}</p>
            </div>
          </div>

          <div className="bg-surface border border-border rounded-xl p-4 shadow-[var(--shadow-card)] flex items-center gap-3">
            <span className="h-9 w-9 rounded-lg bg-[#FEF2F2] border border-[#F8D0D0] text-error inline-flex items-center justify-center shrink-0">
              <AlertTriangle className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs text-muted">Overdue</p>
              <p className="text-lg font-semibold text-ink tabular-nums">{summary.overdueCount}</p>
            </div>
          </div>
        </section>
      )}

      {/* Status tabs */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Maintenance status filter">
        {STATUS_TABS.map((tab) => {
          const isActive = statusTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setLoading(true);
                setStatusTab(tab.key);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                isActive
                  ? 'bg-primary text-white border-primary'
                  : 'bg-surface text-ink border-border hover:bg-page'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Product & sort filters */}
      <div className="bg-surface border border-border rounded-xl p-4 shadow-[var(--shadow-card)] flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <Select
            aria-label="Filter by product"
            options={[
              { value: '', label: 'All Products' },
              ...products.map((p) => ({
                value: p._id,
                label: `${p.productName} (${p.brand})`,
              })),
            ]}
            value={productFilter}
            onChange={(e) => {
              setLoading(true);
              setProductFilter(e.target.value);
            }}
          />
        </div>
        <div className="sm:w-48">
          <Select
            aria-label="Sort records"
            options={[
              { value: 'date_desc', label: 'Newest date first' },
              { value: 'date_asc', label: 'Oldest date first' },
            ]}
            value={sort}
            onChange={(e) => {
              setLoading(true);
              setSort(e.target.value);
            }}
          />
        </div>
      </div>

      {loading ? (
        <div className="bg-surface border border-border rounded-xl py-16 flex flex-col items-center justify-center">
          <Spinner size="lg" />
          <p className="mt-3 text-sm text-muted">Loading maintenance records...</p>
        </div>
      ) : error ? (
        <ErrorState title="Unable to load maintenance" message={error} onRetry={reloadRecords} />
      ) : records.length === 0 ? (
        <EmptyState
          icon={Wrench}
          title={
            hasFilters
              ? 'No matching maintenance records'
              : productsError
                ? 'Product list unavailable'
                : 'No maintenance records yet'
          }
          description={
            hasFilters
              ? 'Try changing the status tab or clearing the product filter.'
              : productsError
                ? 'Retry loading products to see the available products and add maintenance records.'
              : products.length === 0
              ? 'Add a product first to begin tracking its maintenance and service costs.'
              : 'Record completed services or schedule upcoming maintenance for your products.'
          }
          action={
            productsError && !hasFilters ? (
              <Button variant="outline" onClick={retryProducts}>
                Retry loading products
              </Button>
            ) : hasFilters ? (
              <Button
                variant="outline"
                onClick={() => {
                  setLoading(true);
                  setStatusTab('all');
                  setProductFilter('');
                }}
              >
                Clear Filters
              </Button>
            ) : products.length === 0 ? (
              <Link to="/products/new">
                <Button leftIcon={Plus}>Add Product</Button>
              </Link>
            ) : (
              <Button leftIcon={Plus} onClick={openAdd}>
                Add Maintenance Record
              </Button>
            )
          }
        />
      ) : (
        <div className="bg-surface border border-border rounded-xl shadow-[var(--shadow-card)] overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-page/70 border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <th className="py-3 pl-4 pr-3">Product</th>
                  <th className="py-3 px-3">Description</th>
                  <th className="py-3 px-3">Service Date</th>
                  <th className="py-3 px-3">Next Service</th>
                  <th className="py-3 px-3 text-right">Cost</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70 text-sm">
                {records.map((record) => {
                  const statusKey = record.isOverdue ? 'overdue' : record.status;
                  return (
                    <tr key={record._id} className="hover:bg-page/50 transition-colors">
                      <td className="py-3.5 pl-4 pr-3 whitespace-nowrap">
                        <Link
                          to={`/products/${record.productId}`}
                          className="font-medium text-ink text-xs hover:text-primary transition-colors"
                        >
                          {record.product?.productName || 'Product'}
                        </Link>
                        {record.product?.brand && (
                          <p className="text-[11px] text-muted">{record.product.brand}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-xs text-ink max-w-[260px]">
                        <p className="line-clamp-2">{record.description}</p>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-ink whitespace-nowrap tabular-nums">
                        <p>{formatDateOnly(record.serviceDate)}</p>
                        {record.status === 'upcoming' && (
                          <p className={`text-[11px] ${record.isOverdue ? 'text-error' : 'text-muted'}`}>
                            {formatDaysUntil(record.daysUntilService)}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-xs text-muted whitespace-nowrap tabular-nums">
                        {formatDateOnly(record.nextServiceDate)}
                      </td>
                      <td className="py-3.5 px-3 text-xs font-medium text-ink text-right whitespace-nowrap tabular-nums">
                        {formatINR(record.serviceCost)}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <Badge status={statusKey} />
                      </td>
                      <td className="py-3.5 pl-3 pr-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(record)}
                            aria-label="Edit maintenance record"
                            className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-page transition-colors"
                          >
                            <Pencil className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setRecordToDelete(record)}
                            aria-label="Delete maintenance record"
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
            {records.map((record) => {
              const statusKey = record.isOverdue ? 'overdue' : record.status;
              return (
                <li key={record._id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        to={`/products/${record.productId}`}
                        className="text-sm font-semibold text-ink hover:text-primary truncate block"
                      >
                        {record.product?.productName || 'Product'}
                      </Link>
                      <p className="text-xs text-muted mt-0.5">{record.description}</p>
                    </div>
                    <Badge status={statusKey} />
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted tabular-nums">
                    <span>
                      {formatDateOnly(record.serviceDate)}
                      {record.status === 'upcoming' ? ` · ${formatDaysUntil(record.daysUntilService)}` : ''}
                    </span>
                    <span className="font-semibold text-ink">{formatINR(record.serviceCost)}</span>
                  </div>
                  <div className="flex items-center justify-end gap-1 pt-1">
                    <button
                      type="button"
                      onClick={() => openEdit(record)}
                      aria-label="Edit maintenance record"
                      className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-page"
                    >
                      <Pencil className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRecordToDelete(record)}
                      aria-label="Delete maintenance record"
                      className="p-1.5 rounded-lg text-muted hover:text-error hover:bg-[#FEF2F2]"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <MaintenanceFormModal
        isOpen={modalOpen}
        mode={editingRecord ? 'edit' : 'add'}
        initialRecord={editingRecord}
        products={products}
        isSubmitting={isSaving}
        serverError={formError}
        onSubmit={handleSubmit}
        onClose={() => setModalOpen(false)}
      />

      <ConfirmDialog
        isOpen={Boolean(recordToDelete)}
        title="Delete maintenance record?"
        description="This permanently removes this maintenance entry from your service history and updates your dashboard and expense totals."
        confirmLabel="Delete Record"
        cancelLabel="Cancel"
        variant="danger"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setRecordToDelete(null)}
      />
    </div>
  );
}
