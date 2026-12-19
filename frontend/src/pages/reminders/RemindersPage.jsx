import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import { getDashboard } from '../../services/dashboardService';
import { getProducts } from '../../services/productService';
import { getErrorMessage } from '../../services/api';
import { formatDateOnly, formatDaysUntil } from '../../utils/formatters';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { Spinner } from '../../components/common/Loader';

const FILTER_TABS = [
  { key: 'all', label: 'All' },
  { key: 'urgent', label: 'Urgent' },
  { key: 'warranty', label: 'Warranty' },
  { key: 'maintenance', label: 'Maintenance' },
  { key: 'expired', label: 'Expired Warranties' },
];

const SEVERITY_META = {
  urgent: { icon: AlertTriangle, box: 'bg-[#FEF2F2] text-error border-[#F8D0D0]', badge: 'error', label: 'Urgent' },
  warning: { icon: Clock, box: 'bg-[#FEF6E7] text-warning border-[#F3DFB5]', badge: 'warning', label: 'Warning' },
  info: { icon: CalendarClock, box: 'bg-mint-pale text-primary border-mint-soft', badge: 'primary', label: 'Upcoming' },
};

export function RemindersPage() {
  const [reminders, setReminders] = useState([]);
  const [expiredProducts, setExpiredProducts] = useState([]);
  const [activeTab, setActiveTab] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      getDashboard(),
      getProducts({ warrantyStatus: 'expired', sort: 'expiry_desc' }).catch(() => ({ products: [] })),
    ])
      .then(([dashRes, expiredRes]) => {
        if (cancelled) return;
        setReminders(dashRes?.reminders || []);
        setExpiredProducts(expiredRes?.products || []);
        setError('');
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, 'Could not load reminders.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const reload = useCallback(() => {
    setLoading(true);
    setError('');
    setRefreshKey((k) => k + 1);
  }, []);

  const counts = useMemo(
    () => ({
      all: reminders.length + expiredProducts.length,
      urgent: reminders.filter((r) => r.severity === 'urgent').length,
      warranty: reminders.filter((r) => r.type?.startsWith('warranty_')).length,
      maintenance: reminders.filter((r) => r.type?.startsWith('maintenance_')).length,
      expired: expiredProducts.length,
    }),
    [reminders, expiredProducts]
  );

  const visibleReminders = useMemo(() => {
    if (activeTab === 'expired') return [];
    if (activeTab === 'urgent') return reminders.filter((r) => r.severity === 'urgent');
    if (activeTab === 'warranty') return reminders.filter((r) => r.type?.startsWith('warranty_'));
    if (activeTab === 'maintenance') return reminders.filter((r) => r.type?.startsWith('maintenance_'));
    return reminders;
  }, [reminders, activeTab]);

  const showExpired = activeTab === 'all' || activeTab === 'expired';

  if (loading) {
    return (
      <div>
        <PageHeader
          title="Reminders"
          description="Expiring warranties, upcoming maintenance, overdue tasks, and expired coverage."
        />
        <div className="bg-surface border border-border rounded-xl py-20 flex flex-col items-center justify-center">
          <Spinner size="lg" />
          <p className="mt-3 text-sm text-muted">Checking reminders...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader
          title="Reminders"
          description="Expiring warranties, upcoming maintenance, overdue tasks, and expired coverage."
        />
        <ErrorState title="Unable to load reminders" message={error} onRetry={reload} />
      </div>
    );
  }

  const totalVisible = visibleReminders.length + (showExpired ? expiredProducts.length : 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reminders"
        description="Generated from your warranty expiry dates and scheduled maintenance records."
      />

      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Reminder categories">
        {FILTER_TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.key)}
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

      {totalVisible === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={activeTab === 'all' ? 'You are all caught up' : 'No reminders in this category'}
          description={
            activeTab === 'all'
              ? 'There are no expiring warranties, expired products, or upcoming maintenance reminders right now.'
              : 'Select another tab to view other warranty or maintenance alerts.'
          }
        />
      ) : (
        <div className="space-y-6">
          {visibleReminders.length > 0 && (
            <section className="bg-surface border border-border rounded-xl shadow-[var(--shadow-card)] divide-y divide-border/70 overflow-hidden">
              {visibleReminders.map((item) => {
                const meta = SEVERITY_META[item.severity] || SEVERITY_META.info;
                const Icon = meta.icon;
                const isWarranty = item.type?.startsWith('warranty_');
                const daysLabel = isWarranty
                  ? item.daysRemaining === 0
                    ? 'Expires today'
                    : `${item.daysRemaining} day${item.daysRemaining === 1 ? '' : 's'} left`
                  : formatDaysUntil(item.daysRemaining);

                return (
                  <Link
                    key={item.id}
                    to={`/products/${item.productId}`}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 sm:p-5 hover:bg-page/60 transition-colors group"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <span
                        className={`h-9 w-9 rounded-lg border inline-flex items-center justify-center shrink-0 mt-0.5 ${meta.box}`}
                      >
                        <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-ink group-hover:text-primary transition-colors">
                            {item.title}
                          </p>
                          <Badge variant={meta.badge}>{meta.label}</Badge>
                        </div>
                        <p className="text-xs text-ink font-medium mt-1">{item.productName}</p>
                        <p className="text-xs text-muted mt-0.5">{item.message}</p>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 pl-12 sm:pl-0 shrink-0">
                      <span className="text-xs font-semibold text-ink tabular-nums">
                        {daysLabel}
                      </span>
                      <span className="text-[11px] text-muted tabular-nums">
                        {isWarranty ? 'Expires' : 'Due'} {formatDateOnly(item.date)}
                      </span>
                      <span className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-primary mt-0.5">
                        View Product
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </section>
          )}

          {showExpired && expiredProducts.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-ink">Expired Warranties</h2>
                <span className="text-xs text-muted">({expiredProducts.length})</span>
              </div>
              <div className="bg-surface border border-border rounded-xl shadow-[var(--shadow-card)] divide-y divide-border/70 overflow-hidden">
                {expiredProducts.map((product) => (
                  <Link
                    key={product._id}
                    to={`/products/${product._id}`}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 hover:bg-page/60 transition-colors group"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="h-9 w-9 rounded-lg bg-[#FEF2F2] border border-[#F8D0D0] text-error inline-flex items-center justify-center shrink-0">
                        <ShieldAlert className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink group-hover:text-primary transition-colors truncate">
                          {product.productName}
                        </p>
                        <p className="text-xs text-muted truncate">
                          {product.brand} · {product.category}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 pl-12 sm:pl-0 shrink-0">
                      <span className="text-xs text-muted tabular-nums">
                        Expired {formatDateOnly(product.warrantyExpiryDate)}
                      </span>
                      <Badge status="expired" />
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
