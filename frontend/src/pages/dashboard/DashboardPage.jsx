import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  HardDrive,
  IndianRupee,
  Package,
  Plus,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  ShieldPlus,
  Wrench,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../../hooks/useAuth';
import { getDashboard } from '../../services/dashboardService';
import { getErrorMessage } from '../../services/api';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { CategoryIcon } from '../../components/common/CategoryIcon';
import { ErrorState } from '../../components/common/ErrorState';
import { Spinner } from '../../components/common/Loader';
import {
  formatDateOnly,
  formatDaysUntil,
  formatFileSize,
  formatINR,
  formatRemainingDays,
} from '../../utils/formatters';
import { WARRANTY_STATUS_META } from '../../utils/constants';

const SEVERITY_STYLES = {
  urgent: {
    icon: AlertTriangle,
    box: 'bg-[#FEF2F2] text-error border-[#F8D0D0]',
    dot: 'bg-error',
  },
  warning: {
    icon: Clock,
    box: 'bg-[#FEF6E7] text-warning border-[#F3DFB5]',
    dot: 'bg-warning',
  },
  info: {
    icon: CalendarClock,
    box: 'bg-mint-pale text-primary border-mint-soft',
    dot: 'bg-primary',
  },
};

const COMPACT_INR = new Intl.NumberFormat('en-IN', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

function ChartCard({ title, subtitle, action, children, className = '' }) {
  return (
    <section
      className={`bg-surface border border-border rounded-xl p-5 shadow-[var(--shadow-card)] flex flex-col ${className}`}
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
          {subtitle && <p className="text-xs text-muted mt-0.5">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="flex-1 min-w-0">{children}</div>
    </section>
  );
}

function SmallEmpty({ icon: Icon, text }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4">
      <div className="h-9 w-9 rounded-lg bg-page border border-border text-muted flex items-center justify-center mb-2.5">
        <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      </div>
      <p className="text-xs text-muted max-w-[240px]">{text}</p>
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getDashboard()
      .then((data) => {
        if (!cancelled) {
          setDashboard(data);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, 'Could not load dashboard overview.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const handleRetry = useCallback(() => {
    setLoading(true);
    setError('');
    setRefreshKey((k) => k + 1);
  }, []);

  const firstName = user?.name?.split(' ')[0] || 'there';

  const header = (
    <PageHeader
      title={`Welcome back, ${firstName}`}
      description="Here is an overview of your products, warranties, and maintenance activity."
      actions={
        <Link to="/products/new">
          <Button leftIcon={Plus}>Add Product</Button>
        </Link>
      }
    />
  );

  if (loading) {
    return (
      <div>
        {header}
        <div className="bg-surface border border-border rounded-xl py-20 flex flex-col items-center justify-center">
          <Spinner size="lg" />
          <p className="mt-3 text-sm text-muted">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  if (error || !dashboard) {
    return (
      <div>
        {header}
        <ErrorState
          title="Unable to load dashboard"
          message={error || 'Dashboard data is unavailable right now.'}
          onRetry={handleRetry}
        />
      </div>
    );
  }

  const {
    stats,
    charts,
    recentProducts = [],
    upcomingWarrantyExpirations = [],
    upcomingMaintenance = [],
    overdueMaintenance = [],
    reminders = [],
  } = dashboard;

  const warrantyDistribution = charts?.warrantyDistribution || [];
  const activeWarrantySlices = warrantyDistribution.filter((item) => item.value > 0);
  const categoryDistribution = charts?.categoryDistribution || [];
  const monthlyExpenses = (charts?.monthlyMaintenanceExpenses || []).map((m) => ({
    ...m,
    shortLabel: m.label.split(' ')[0],
  }));
  const hasExpenses = monthlyExpenses.some((m) => m.expenses > 0);
  const combinedMaintenance = [...overdueMaintenance, ...upcomingMaintenance].slice(0, 5);
  const storage = stats?.storage;

  const statItems = [
    {
      label: 'Total Products',
      value: stats.totalProducts,
      icon: Package,
      iconStyle: 'bg-mint-pale text-primary border-mint-soft',
      to: '/products',
      emphasize: true,
    },
    {
      label: 'Active Warranties',
      value: stats.activeWarranties,
      icon: ShieldCheck,
      iconStyle: 'bg-mint-pale text-success border-mint-soft',
      to: '/warranty-tracker?status=active',
    },
    {
      label: 'Expiring Soon',
      value: stats.expiringWarranties,
      icon: Clock,
      iconStyle: 'bg-[#FEF6E7] text-warning border-[#F3DFB5]',
      to: '/warranty-tracker?status=expiring_soon',
    },
    {
      label: 'Expired',
      value: stats.expiredWarranties,
      icon: ShieldAlert,
      iconStyle: 'bg-[#FEF2F2] text-error border-[#F8D0D0]',
      to: '/warranty-tracker?status=expired',
    },
    {
      label: 'No Warranty',
      value: stats.productsWithoutWarranty,
      icon: ShieldOff,
      iconStyle: 'bg-page text-muted border-border',
      to: '/warranty-tracker?status=no_warranty',
    },
  ];

  return (
    <div className="space-y-6">
      {header}

      {/* Primary warranty KPI strip */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4" aria-label="Warranty summary">
        {statItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              to={item.to}
              className={`group rounded-xl border p-4 transition-colors duration-150 shadow-[var(--shadow-card)] ${
                item.emphasize
                  ? 'col-span-2 sm:col-span-1 bg-mint-pale/60 border-mint-soft hover:border-primary/40'
                  : 'bg-surface border-border hover:border-[#cbd5d0]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted">{item.label}</span>
                <span
                  className={`h-8 w-8 rounded-lg border inline-flex items-center justify-center shrink-0 ${item.iconStyle}`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-semibold tracking-tight text-ink tabular-nums">
                {item.value}
              </p>
            </Link>
          );
        })}
      </section>

      {/* Secondary summary: purchase value, extended warranty, completed maintenance, storage */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Value and storage summary">
        <div className="bg-surface border border-border rounded-xl p-4 shadow-[var(--shadow-card)] flex items-center gap-3.5">
          <span className="h-10 w-10 rounded-lg bg-mint-pale border border-mint-soft text-primary inline-flex items-center justify-center shrink-0">
            <IndianRupee className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Product Purchase Value</p>
            <p className="text-lg font-semibold text-ink tabular-nums truncate">
              {formatINR(stats.totalPurchaseValue)}
            </p>
          </div>
        </div>

        <Link
          to="/warranty-tracker"
          className="bg-surface border border-border hover:border-[#cbd5d0] rounded-xl p-4 shadow-[var(--shadow-card)] flex items-center gap-3.5 transition-colors"
        >
          <span className="h-10 w-10 rounded-lg bg-[#EFF6FF] border border-[#CFE0EC] text-[#2F6B8F] inline-flex items-center justify-center shrink-0">
            <ShieldPlus className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Extended Warranties</p>
            <p className="text-lg font-semibold text-ink tabular-nums truncate">
              {formatINR(stats.totalExtendedWarrantyExpenses || 0)}
            </p>
            <p className="text-[11px] text-muted tabular-nums">
              {stats.productsWithExtendedWarranty || 0} covered
              {(stats.expiringExtendedWarranties || 0) > 0
                ? ` · ${stats.expiringExtendedWarranties} expiring`
                : (stats.upcomingExtendedWarranties || 0) > 0
                ? ` · ${stats.upcomingExtendedWarranties} upcoming`
                : ''}
            </p>
          </div>
        </Link>

        <div className="bg-surface border border-border rounded-xl p-4 shadow-[var(--shadow-card)] flex items-center gap-3.5">
          <span className="h-10 w-10 rounded-lg bg-page border border-border text-ink inline-flex items-center justify-center shrink-0">
            <Wrench className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Completed Maintenance</p>
            <p className="text-lg font-semibold text-ink tabular-nums truncate">
              {formatINR(stats.totalMaintenanceExpenses)}
            </p>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-xl p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-muted">
              <HardDrive className="h-4 w-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
              Document Storage
            </span>
            <span className="text-xs font-medium text-ink tabular-nums">
              {storage ? `${storage.usedPercent}%` : '0%'}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-page border border-border/70 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                (storage?.usedPercent || 0) >= 90 ? 'bg-error' : 'bg-primary'
              }`}
              style={{ width: `${Math.min(100, storage?.usedPercent || 0)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted tabular-nums">
            {storage
              ? `${formatFileSize(storage.usedBytes)} of ${formatFileSize(storage.quotaBytes)} used · ${storage.documentCount} file${storage.documentCount === 1 ? '' : 's'}`
              : 'No storage data available'}
          </p>
        </div>
      </section>

      {/* Primary charts: asymmetric 5 / 7 split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <ChartCard
          title="Warranty Status"
          subtitle="Distribution across your registered products"
          className="lg:col-span-5"
        >
          {stats.totalProducts === 0 ? (
            <SmallEmpty
              icon={ShieldCheck}
              text="Add your first product to see warranty coverage distribution."
            />
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="relative h-[200px] w-[200px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={activeWarrantySlices}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={86}
                      paddingAngle={2}
                      strokeWidth={0}
                    >
                      {activeWarrantySlices.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={WARRANTY_STATUS_META[entry.status]?.color || '#94A3B8'}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => [`${value} product${value === 1 ? '' : 's'}`, 'Count']}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E2E8E5',
                        borderRadius: '8px',
                        fontSize: '12px',
                        boxShadow: '0 4px 16px rgba(32,43,40,0.08)',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-semibold text-ink tabular-nums">
                    {stats.totalProducts}
                  </span>
                  <span className="text-[11px] text-muted">
                    {stats.totalProducts === 1 ? 'Product' : 'Products'}
                  </span>
                </div>
              </div>

              <ul className="w-full space-y-2.5 flex-1">
                {warrantyDistribution.map((entry) => {
                  const percent =
                    stats.totalProducts > 0
                      ? Math.round((entry.value / stats.totalProducts) * 100)
                      : 0;
                  return (
                    <li key={entry.status} className="flex items-center justify-between gap-3 text-xs">
                      <span className="flex items-center gap-2 text-ink min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: WARRANTY_STATUS_META[entry.status]?.color || '#94A3B8',
                          }}
                        />
                        <span className="truncate">{entry.name}</span>
                      </span>
                      <span className="text-muted tabular-nums shrink-0">
                        <span className="font-medium text-ink">{entry.value}</span> ({percent}%)
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="Maintenance Expenses"
          subtitle="Completed service costs over the last 6 months"
          className="lg:col-span-7"
        >
          {!hasExpenses ? (
            <SmallEmpty
              icon={Wrench}
              text="No completed maintenance expenses recorded in the last 6 months."
            />
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyExpenses} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8E5" />
                  <XAxis
                    dataKey="shortLabel"
                    tick={{ fill: '#64748B', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                    tickFormatter={(v) => `₹${COMPACT_INR.format(v)}`}
                  />
                  <Tooltip
                    formatter={(value) => [formatINR(value), 'Expenses']}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.label || ''}
                    cursor={{ fill: '#F0F8F4' }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8E5',
                      borderRadius: '8px',
                      fontSize: '12px',
                      boxShadow: '0 4px 16px rgba(32,43,40,0.08)',
                    }}
                  />
                  <Bar dataKey="expenses" fill="#347C65" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>
      </div>

      {/* Needs Your Attention + Category Distribution: asymmetric 7 / 5 split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <ChartCard
          title="Needs Your Attention"
          subtitle="Expiring warranties, upcoming services, and overdue items"
          className="lg:col-span-7"
          action={
            reminders.length > 0 && (
              <Link
                to="/reminders"
                className="text-xs font-medium text-primary hover:text-primary-hover inline-flex items-center gap-1 shrink-0"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )
          }
        >
          {reminders.length === 0 ? (
            <div className="flex items-center gap-3 rounded-lg bg-mint-pale/60 border border-mint-soft p-4">
              <CheckCircle2 className="h-5 w-5 text-success shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-ink">All caught up</p>
                <p className="text-xs text-muted mt-0.5">
                  No urgent warranty expirations or overdue maintenance tasks right now.
                </p>
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-border/70">
              {reminders.slice(0, 6).map((item) => {
                const style = SEVERITY_STYLES[item.severity] || SEVERITY_STYLES.info;
                const Icon = style.icon;
                return (
                  <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                    <Link
                      to={`/products/${item.productId}`}
                      className="flex items-start justify-between gap-3 group rounded-lg hover:bg-page -mx-2 px-2 py-1 transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className={`h-8 w-8 rounded-lg border inline-flex items-center justify-center shrink-0 mt-0.5 ${style.box}`}
                        >
                          <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-ink group-hover:text-primary transition-colors truncate">
                            {item.title} · {item.productName}
                          </p>
                          <p className="text-xs text-muted mt-0.5">{item.message}</p>
                        </div>
                      </div>
                      <span className="text-xs font-medium text-muted whitespace-nowrap shrink-0 mt-0.5 tabular-nums">
                        {formatDateOnly(item.date)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </ChartCard>

        <ChartCard
          title="Products by Category"
          subtitle="Breakdown of registered items"
          className="lg:col-span-5"
        >
          {categoryDistribution.length === 0 ? (
            <SmallEmpty icon={Package} text="Categories will appear once you add products." />
          ) : (
            <div style={{ height: Math.max(180, categoryDistribution.length * 36) }} className="w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryDistribution}
                  layout="vertical"
                  margin={{ top: 0, right: 16, left: 4, bottom: 0 }}
                >
                  <XAxis type="number" allowDecimals={false} hide />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={132}
                    tick={{ fill: '#202B28', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value) => [`${value} product${value === 1 ? '' : 's'}`, 'Count']}
                    cursor={{ fill: '#F0F8F4' }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8E5',
                      borderRadius: '8px',
                      fontSize: '12px',
                      boxShadow: '0 4px 16px rgba(32,43,40,0.08)',
                    }}
                  />
                  <Bar dataKey="value" fill="#347C65" radius={[0, 6, 6, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>
      </div>

      {/* Bottom lists */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <ChartCard
          title="Recently Added Products"
          subtitle="Your latest registered items"
          action={
            <Link
              to="/products"
              className="text-xs font-medium text-primary hover:text-primary-hover shrink-0"
            >
              View all
            </Link>
          }
        >
          {recentProducts.length === 0 ? (
            <SmallEmpty icon={Package} text="No products added yet." />
          ) : (
            <ul className="divide-y divide-border/70">
              {recentProducts.map((product) => (
                <li key={product._id} className="py-2.5 first:pt-0 last:pb-0">
                  <Link
                    to={`/products/${product._id}`}
                    className="flex items-center justify-between gap-3 group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryIcon category={product.category} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink group-hover:text-primary truncate transition-colors">
                          {product.productName}
                        </p>
                        <p className="text-xs text-muted truncate">{product.brand}</p>
                      </div>
                    </div>
                    <Badge status={product.overallWarrantyStatus || product.warrantyStatus} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </ChartCard>

        <ChartCard
          title="Upcoming Warranty Expirations"
          subtitle="Expiring within the next 30 days"
          action={
            <Link
              to="/warranty-tracker?status=expiring_soon"
              className="text-xs font-medium text-primary hover:text-primary-hover shrink-0"
            >
              Tracker
            </Link>
          }
        >
          {upcomingWarrantyExpirations.length === 0 ? (
            <SmallEmpty icon={Clock} text="No warranties expiring in the next 30 days." />
          ) : (
            <ul className="divide-y divide-border/70">
              {upcomingWarrantyExpirations.slice(0, 5).map((product) => (
                <li key={product._id} className="py-2.5 first:pt-0 last:pb-0">
                  <Link
                    to={`/products/${product._id}`}
                    className="flex items-center justify-between gap-3 group"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink group-hover:text-primary truncate transition-colors">
                        {product.productName}
                      </p>
                      <p className="text-xs text-muted">
                        Expires {formatDateOnly(product.effectiveWarrantyEndDate || product.warrantyExpiryDate)}
                      </p>
                    </div>
                    <Badge variant="warning">
                      {formatRemainingDays(
                        product.overallWarrantyStatus || product.warrantyStatus,
                        product.overallRemainingDays ?? product.remainingDays
                      )}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </ChartCard>

        <ChartCard
          title="Upcoming & Overdue Maintenance"
          subtitle={`${stats.overdueMaintenanceCount} overdue · ${stats.upcomingMaintenanceCount} upcoming`}
          action={
            <Link
              to="/maintenance"
              className="text-xs font-medium text-primary hover:text-primary-hover shrink-0"
            >
              Manage
            </Link>
          }
        >
          {combinedMaintenance.length === 0 ? (
            <SmallEmpty icon={Wrench} text="No overdue or upcoming maintenance in the next 30 days." />
          ) : (
            <ul className="divide-y divide-border/70">
              {combinedMaintenance.map((item) => {
                const isOverdue = item.daysUntil < 0;
                return (
                  <li key={`${item.maintenanceId}-${item.source}`} className="py-2.5 first:pt-0 last:pb-0">
                    <Link
                      to={`/products/${item.productId}`}
                      className="flex items-center justify-between gap-3 group"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink group-hover:text-primary truncate transition-colors">
                          {item.productName}
                        </p>
                        <p className="text-xs text-muted truncate">{item.description}</p>
                      </div>
                      <Badge variant={isOverdue ? 'error' : 'primary'}>
                        {formatDaysUntil(item.daysUntil)}
                      </Badge>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </ChartCard>
      </div>
    </div>
  );
}
