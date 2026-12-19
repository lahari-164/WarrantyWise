import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { IndianRupee, Package, Plus, Search, ShieldPlus, Wallet, Wrench } from 'lucide-react';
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
import { getDashboard } from '../../services/dashboardService';
import { getProducts } from '../../services/productService';
import { getMaintenanceRecords } from '../../services/maintenanceService';
import { getErrorMessage } from '../../services/api';
import { PRODUCT_CATEGORIES } from '../../utils/constants';
import { formatDateOnly, formatINR } from '../../utils/formatters';
import { PageHeader } from '../../components/common/PageHeader';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Button } from '../../components/common/Button';
import { CategoryIcon } from '../../components/common/CategoryIcon';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { Spinner } from '../../components/common/Loader';

const COMPACT_INR = new Intl.NumberFormat('en-IN', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

export function ExpensesPage() {
  const [dashboard, setDashboard] = useState(null);
  const [products, setProducts] = useState([]);
  const [completedRecords, setCompletedRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState('total_desc');
  const [historyProductFilter, setHistoryProductFilter] = useState('');

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      getDashboard(),
      getProducts({ sort: 'newest' }),
      getMaintenanceRecords({ status: 'completed', sort: 'date_desc' }),
    ])
      .then(([dashRes, prodRes, maintRes]) => {
        if (cancelled) return;
        setDashboard(dashRes);
        setProducts(prodRes.products || []);
        setCompletedRecords(maintRes.records || []);
        setError('');
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, 'Could not load expense reports.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const reloadAll = useCallback(() => {
    setLoading(true);
    setError('');
    setRefreshKey((k) => k + 1);
  }, []);

  // Group completed maintenance cost per productId using real backend records
  const maintenanceByProduct = useMemo(() => {
    const map = new Map();
    completedRecords.forEach((record) => {
      const current = map.get(record.productId) || { total: 0, count: 0 };
      map.set(record.productId, {
        total: current.total + (Number(record.serviceCost) || 0),
        count: current.count + 1,
      });
    });
    return map;
  }, [completedRecords]);

  const productExpenseRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = products
      .filter((p) => {
        if (categoryFilter && p.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          p.productName.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q)
        );
      })
      .map((p) => {
        const maint = maintenanceByProduct.get(p._id) || { total: 0, count: 0 };
        const purchase = Number(p.purchasePrice) || 0;
        const extCost = Number(p.extendedWarranty?.cost) || 0;
        const roundedMaint = Math.round(maint.total * 100) / 100;
        return {
          ...p,
          purchaseCost: purchase,
          extendedWarrantyCost: extCost,
          maintenanceCost: roundedMaint,
          serviceCount: maint.count,
          totalCost: Math.round((purchase + extCost + roundedMaint) * 100) / 100,
        };
      });

    rows.sort((a, b) => {
      if (sortBy === 'total_desc') return b.totalCost - a.totalCost;
      if (sortBy === 'extended_desc') return b.extendedWarrantyCost - a.extendedWarrantyCost;
      if (sortBy === 'maintenance_desc') return b.maintenanceCost - a.maintenanceCost;
      if (sortBy === 'purchase_desc') return b.purchaseCost - a.purchaseCost;
      return a.productName.localeCompare(b.productName);
    });
    return rows;
  }, [products, maintenanceByProduct, search, categoryFilter, sortBy]);

  const filteredHistory = useMemo(() => {
    if (!historyProductFilter) return completedRecords;
    return completedRecords.filter((r) => r.productId === historyProductFilter);
  }, [completedRecords, historyProductFilter]);

  const totalPurchase = dashboard?.stats?.totalPurchaseValue || 0;
  const totalExtended = dashboard?.stats?.totalExtendedWarrantyExpenses || 0;
  const totalMaintenance = dashboard?.stats?.totalMaintenanceExpenses || 0;
  const overallExpenses =
    dashboard?.stats?.overallExpenses !== undefined
      ? dashboard.stats.overallExpenses
      : Math.round((totalPurchase + totalExtended + totalMaintenance) * 100) / 100;

  const breakdownRows = [
    { name: 'Product Purchases', value: totalPurchase, color: '#347C65' },
    { name: 'Extended Warranties', value: totalExtended, color: '#2F6B8F' },
    { name: 'Maintenance Expenses', value: totalMaintenance, color: '#B7791F' },
  ];
  const splitChartData = breakdownRows.filter((d) => d.value > 0);

  const monthlyExpenses = (dashboard?.charts?.monthlyMaintenanceExpenses || []).map((m) => ({
    ...m,
    shortLabel: m.label.split(' ')[0],
  }));
  const hasMonthlyExpenses = monthlyExpenses.some((m) => m.expenses > 0);

  if (loading) {
    return (
      <div>
        <PageHeader
          title="Expenses & Reports"
          description="Track product purchase value, completed maintenance spending, and overall ownership costs."
        />
        <div className="bg-surface border border-border rounded-xl py-20 flex flex-col items-center justify-center">
          <Spinner size="lg" />
          <p className="mt-3 text-sm text-muted">Loading expense reports...</p>
        </div>
      </div>
    );
  }

  if (error || !dashboard) {
    return (
      <div>
        <PageHeader
          title="Expenses & Reports"
          description="Track product purchase value, completed maintenance spending, and overall ownership costs."
        />
        <ErrorState title="Unable to load expenses" message={error} onRetry={reloadAll} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expenses & Reports"
        description="Total purchase value, completed maintenance costs, and product-wise spending."
      />

      {/* KPI Strip: Overall = Purchase + Extended Warranty + Completed Maintenance */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Expense totals">
        <div className="bg-mint-pale/60 border border-mint-soft rounded-xl p-5 shadow-[var(--shadow-card)] flex items-center gap-3.5">
          <span className="h-10 w-10 rounded-lg bg-surface border border-mint-soft text-primary inline-flex items-center justify-center shrink-0">
            <Wallet className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Overall Expenses</p>
            <p className="text-xl font-semibold text-ink tabular-nums truncate">
              {formatINR(overallExpenses)}
            </p>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-xl p-5 shadow-[var(--shadow-card)] flex items-center gap-3.5">
          <span className="h-10 w-10 rounded-lg bg-mint-pale border border-mint-soft text-primary inline-flex items-center justify-center shrink-0">
            <Package className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Product Purchases</p>
            <p className="text-xl font-semibold text-ink tabular-nums truncate">
              {formatINR(totalPurchase)}
            </p>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-xl p-5 shadow-[var(--shadow-card)] flex items-center gap-3.5">
          <span className="h-10 w-10 rounded-lg bg-[#EFF6FF] border border-[#CFE0EC] text-[#2F6B8F] inline-flex items-center justify-center shrink-0">
            <ShieldPlus className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Extended Warranties</p>
            <p className="text-xl font-semibold text-ink tabular-nums truncate">
              {formatINR(totalExtended)}
            </p>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-xl p-5 shadow-[var(--shadow-card)] flex items-center gap-3.5">
          <span className="h-10 w-10 rounded-lg bg-[#FEF6E7] border border-[#F3DFB5] text-warning inline-flex items-center justify-center shrink-0">
            <Wrench className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Maintenance Expenses</p>
            <p className="text-xl font-semibold text-ink tabular-nums truncate">
              {formatINR(totalMaintenance)}
            </p>
            <p className="text-[11px] text-muted">Completed services only</p>
          </div>
        </div>
      </section>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-5 bg-surface border border-border rounded-xl p-5 shadow-[var(--shadow-card)]">
          <h2 className="text-sm font-semibold text-ink">Expense Breakdown</h2>
          <p className="text-xs text-muted mt-0.5 mb-4">Purchases, extended warranties &amp; maintenance</p>

          {overallExpenses === 0 ? (
            <div className="py-12 text-center text-xs text-muted">
              No purchase or maintenance expenses recorded yet.
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div className="relative h-[190px] w-[190px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={splitChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={82}
                      paddingAngle={2}
                      strokeWidth={0}
                    >
                      {splitChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => [formatINR(value), 'Amount']}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E2E8E5',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-2 text-center">
                  <IndianRupee className="h-3.5 w-3.5 text-muted mb-0.5" aria-hidden="true" />
                  <span className="text-sm font-semibold text-ink tabular-nums">
                    {COMPACT_INR.format(overallExpenses)}
                  </span>
                </div>
              </div>

              <ul className="w-full space-y-3 text-xs">
                {breakdownRows.map((item) => {
                  const pct =
                    overallExpenses > 0 ? Math.round((item.value / overallExpenses) * 100) : 0;
                  return (
                    <li key={item.name} className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-ink font-medium">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          {item.name}
                        </span>
                        <span className="text-muted tabular-nums">{pct}%</span>
                      </div>
                      <p className="pl-4.5 font-semibold text-ink tabular-nums">
                        {formatINR(item.value)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>

        <section className="lg:col-span-7 bg-surface border border-border rounded-xl p-5 shadow-[var(--shadow-card)]">
          <h2 className="text-sm font-semibold text-ink">Monthly Maintenance Expenses</h2>
          <p className="text-xs text-muted mt-0.5 mb-4">
            Completed service costs over the last 6 calendar months
          </p>

          {!hasMonthlyExpenses ? (
            <div className="py-12 text-center text-xs text-muted">
              No completed maintenance expenses recorded in the last 6 months.
            </div>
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
                    width={54}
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
                    }}
                  />
                  <Bar dataKey="expenses" fill="#347C65" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Product-wise Expenses */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-ink">Product-wise Expenses</h2>
            <p className="text-xs text-muted">
              Purchase price plus extended warranty and completed maintenance per product.
            </p>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-xl p-4 shadow-[var(--shadow-card)] grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            aria-label="Search products"
            placeholder="Search product or brand..."
            icon={Search}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            aria-label="Filter by category"
            options={[
              { value: '', label: 'All Categories' },
              ...PRODUCT_CATEGORIES.map((c) => ({ value: c, label: c })),
            ]}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          />
          <Select
            aria-label="Sort product expenses"
            options={[
              { value: 'total_desc', label: 'Highest total first' },
              { value: 'extended_desc', label: 'Highest ext. warranty first' },
              { value: 'maintenance_desc', label: 'Highest maintenance first' },
              { value: 'purchase_desc', label: 'Highest purchase first' },
              { value: 'name_asc', label: 'Name (A–Z)' },
            ]}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          />
        </div>

        {products.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No products yet"
            description="Add a product to start tracking purchase value and ownership costs."
            action={
              <Link to="/products/new">
                <Button leftIcon={Plus}>Add Product</Button>
              </Link>
            }
          />
        ) : productExpenseRows.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No matching products"
            description="No product expenses match your current search or category filter."
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('');
                }}
              >
                Clear Filters
              </Button>
            }
          />
        ) : (
          <div className="bg-surface border border-border rounded-xl shadow-[var(--shadow-card)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-page/70 border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted">
                    <th className="py-3 pl-4 pr-3">Product</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3 text-right">Purchase Price</th>
                    <th className="py-3 px-3 text-right">Ext. Warranty</th>
                    <th className="py-3 px-3 text-right">Maintenance</th>
                    <th className="py-3 pl-3 pr-4 text-right">Total Spent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70 text-sm">
                  {productExpenseRows.map((row) => (
                    <tr key={row._id} className="hover:bg-page/50 transition-colors">
                      <td className="py-3 pl-4 pr-3">
                        <Link
                          to={`/products/${row._id}`}
                          className="flex items-center gap-3 group"
                        >
                          <CategoryIcon category={row.category} size="sm" />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-ink group-hover:text-primary transition-colors truncate">
                              {row.productName}
                            </p>
                            <p className="text-[11px] text-muted truncate">{row.brand}</p>
                          </div>
                        </Link>
                      </td>
                      <td className="py-3 px-3 text-xs text-muted whitespace-nowrap">
                        {row.category}
                      </td>
                      <td className="py-3 px-3 text-xs text-ink text-right whitespace-nowrap tabular-nums">
                        {formatINR(row.purchaseCost)}
                      </td>
                      <td className="py-3 px-3 text-xs text-ink text-right whitespace-nowrap tabular-nums">
                        {row.extendedWarranty ? formatINR(row.extendedWarrantyCost) : '—'}
                      </td>
                      <td className="py-3 px-3 text-xs text-ink text-right whitespace-nowrap tabular-nums">
                        <span>{formatINR(row.maintenanceCost)}</span>
                        {row.serviceCount > 0 && (
                          <span className="block text-[11px] text-muted">
                            {row.serviceCount} service{row.serviceCount === 1 ? '' : 's'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pl-3 pr-4 text-xs font-semibold text-ink text-right whitespace-nowrap tabular-nums">
                        {formatINR(row.totalCost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Maintenance Expense History */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink">Maintenance Expense History</h2>
            <p className="text-xs text-muted">All completed maintenance records counted toward expenses.</p>
          </div>
          <div className="sm:w-64">
            <Select
              aria-label="Filter expense history by product"
              options={[
                { value: '', label: 'All Products' },
                ...products.map((p) => ({ value: p._id, label: p.productName })),
              ]}
              value={historyProductFilter}
              onChange={(e) => setHistoryProductFilter(e.target.value)}
            />
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <EmptyState
            icon={Wrench}
            title="No completed maintenance expenses"
            description="Expenses are recorded once a maintenance service is marked as completed."
          />
        ) : (
          <div className="bg-surface border border-border rounded-xl shadow-[var(--shadow-card)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-page/70 border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted">
                    <th className="py-3 pl-4 pr-3">Service Date</th>
                    <th className="py-3 px-3">Product</th>
                    <th className="py-3 px-3">Description</th>
                    <th className="py-3 pl-3 pr-4 text-right">Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70 text-sm">
                  {filteredHistory.map((record) => (
                    <tr key={record._id} className="hover:bg-page/50 transition-colors">
                      <td className="py-3 pl-4 pr-3 text-xs text-ink whitespace-nowrap tabular-nums">
                        {formatDateOnly(record.serviceDate)}
                      </td>
                      <td className="py-3 px-3 text-xs whitespace-nowrap">
                        <Link
                          to={`/products/${record.productId}`}
                          className="font-medium text-ink hover:text-primary transition-colors"
                        >
                          {record.product?.productName || 'Product'}
                        </Link>
                      </td>
                      <td className="py-3 px-3 text-xs text-muted max-w-md">
                        {record.description}
                      </td>
                      <td className="py-3 pl-3 pr-4 text-xs font-semibold text-ink text-right whitespace-nowrap tabular-nums">
                        {formatINR(record.serviceCost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
