import Maintenance from '../models/Maintenance.js';
import Product from '../models/Product.js';
import { calculateStorageUsage } from '../services/documentService.js';
import { asyncHandler } from '../utils/appError.js';
import { CATEGORIES, roundMoney } from '../utils/validationUtils.js';
import {
  diffInDays,
  formatDateOnly,
  parseDateOnly,
  serializeProduct,
  todayUTC,
} from '../utils/warrantyUtils.js';

const SEVERITY_RANK = { urgent: 0, warning: 1, info: 2 };
const WARRANTY_LABELS = {
  active: 'Active',
  expiring_soon: 'Expiring Soon',
  expired: 'Expired',
  no_warranty: 'No Warranty',
  upcoming: 'Upcoming',
  gap: 'Coverage Gap',
};

export const getDashboard = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const today = todayUTC();

  // Two simple user-specific queries; everything else is calculated in JavaScript
  const [products, allMaintenance] = await Promise.all([
    Product.find({ userId }).lean(),
    Maintenance.find({ userId }).lean(),
  ]);

  const productNames = new Map(products.map((p) => [String(p._id), p.productName]));
  // Ignore any orphaned records whose product no longer exists
  const records = allMaintenance.filter((m) => productNames.has(String(m.productId)));

  // ---------- Product & coverage statistics (each product counted ONCE by overallWarrantyStatus) ----------
  const serialized = products.map((p) => serializeProduct(p, today));
  const countByOverall = {
    active: 0,
    expiring_soon: 0,
    expired: 0,
    no_warranty: 0,
    upcoming: 0,
    gap: 0,
  };
  serialized.forEach((p) => {
    if (countByOverall[p.overallWarrantyStatus] !== undefined) {
      countByOverall[p.overallWarrantyStatus] += 1;
    }
  });

  // Extended warranty metrics (informational; separate from mutually exclusive overall product counts)
  const extProducts = serialized.filter((p) => Boolean(p.extendedWarranty));
  const activeExtendedWarranties = extProducts.filter((p) => p.extendedWarrantyStatus === 'active').length;
  const upcomingExtendedWarranties = extProducts.filter((p) => p.extendedWarrantyStatus === 'upcoming').length;
  const expiringExtendedWarranties = extProducts.filter((p) => p.extendedWarrantyStatus === 'expiring_soon').length;
  const expiredExtendedWarranties = extProducts.filter((p) => p.extendedWarrantyStatus === 'expired').length;
  const coverageGapCount = serialized.filter((p) => p.hasCoverageGap).length;

  const totalPurchaseValue = roundMoney(products.reduce((sum, p) => sum + p.purchasePrice, 0));
  const totalExtendedWarrantyExpenses = roundMoney(
    products.reduce((sum, p) => sum + (p.extendedWarranty?.cost || 0), 0)
  );

  // ---------- Maintenance statistics ----------
  const completed = records.filter((r) => r.status === 'completed');
  const totalMaintenanceExpenses = roundMoney(completed.reduce((sum, r) => sum + r.serviceCost, 0));
  const overallExpenses = roundMoney(
    totalPurchaseValue + totalExtendedWarrantyExpenses + totalMaintenanceExpenses
  );

  const explicitUpcoming = records.filter((r) => r.status === 'upcoming');
  const overdueRecords = explicitUpcoming
    .filter((r) => r.serviceDate < today)
    .sort((a, b) => a.serviceDate - b.serviceDate);
  const scheduledRecords = explicitUpcoming.filter((r) => r.serviceDate >= today);

  // Implicit follow-ups: latest completed record per product, if it has a future nextServiceDate
  const explicitKeys = new Set(explicitUpcoming.map((r) => `${r.productId}_${formatDateOnly(r.serviceDate)}`));
  const latestCompleted = new Map();
  for (const r of completed) {
    const key = String(r.productId);
    const current = latestCompleted.get(key);
    if (
      !current ||
      r.serviceDate > current.serviceDate ||
      (r.serviceDate.getTime() === current.serviceDate.getTime() && r.createdAt > current.createdAt)
    ) {
      latestCompleted.set(key, r);
    }
  }
  const followUps = [];
  for (const r of latestCompleted.values()) {
    if (!r.nextServiceDate || r.nextServiceDate < today) continue;
    if (explicitKeys.has(`${r.productId}_${formatDateOnly(r.nextServiceDate)}`)) continue; // no double counting
    followUps.push(r);
  }

  const toItem = (record, date, source) => ({
    maintenanceId: String(record._id),
    productId: String(record.productId),
    productName: productNames.get(String(record.productId)),
    description: record.description,
    serviceCost: record.serviceCost,
    date: formatDateOnly(date),
    daysUntil: diffInDays(today, date), // negative = overdue
    source, // "scheduled" (explicit upcoming record) or "follow_up" (from a completed record)
  });

  const upcomingItems = [
    ...scheduledRecords.map((r) => toItem(r, r.serviceDate, 'scheduled')),
    ...followUps.map((r) => toItem(r, r.nextServiceDate, 'follow_up')),
  ].sort((a, b) => a.daysUntil - b.daysUntil);
  const overdueItems = overdueRecords.map((r) => toItem(r, r.serviceDate, 'scheduled'));

  // ---------- Charts (Recharts-friendly arrays) ----------
  const coreStatuses = ['active', 'expiring_soon', 'expired', 'no_warranty'];
  const extraStatuses = ['upcoming', 'gap'].filter((s) => countByOverall[s] > 0);
  const warrantyDistribution = [...coreStatuses, ...extraStatuses].map((status) => ({
    name: WARRANTY_LABELS[status],
    status,
    value: countByOverall[status],
  }));

  const categoryDistribution = CATEGORIES.map((category) => ({
    name: category,
    value: products.filter((p) => p.category === category).length,
  })).filter((c) => c.value > 0);

  // Last six calendar months (including the current month), oldest first
  const months = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - i, 1));
    months.push({
      month: d.toISOString().slice(0, 7),
      label: d.toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }),
      expenses: 0,
    });
  }
  for (const r of completed) {
    const bucket = months.find((m) => m.month === r.serviceDate.toISOString().slice(0, 7));
    if (bucket) bucket.expenses += r.serviceCost;
  }
  months.forEach((m) => { m.expenses = roundMoney(m.expenses); });

  // ---------- Lists ----------
  const recentProducts = [...products]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 5)
    .map((p) => serializeProduct(p, today));

  // Products whose effective uninterrupted coverage is expiring within 30 days
  const upcomingWarrantyExpirations = serialized
    .filter((p) => p.overallWarrantyStatus === 'expiring_soon')
    .sort((a, b) => a.overallRemainingDays - b.overallRemainingDays);

  const upcomingMaintenance = upcomingItems.filter((i) => i.daysUntil <= 30);

  const expiredExtendedList = extProducts
    .filter((p) => p.extendedWarrantyStatus === 'expired')
    .sort((a, b) => b.extendedWarranty.coverageEndDate.localeCompare(a.extendedWarranty.coverageEndDate));

  // ---------- Reminders (generated on the fly, de-duplicated, no false alerts across continuous coverage) ----------
  const reminders = [];
  const seen = new Set();
  const addReminder = (reminder) => {
    const id = `${reminder.type}:${reminder.productId}:${reminder.date}`;
    if (seen.has(id)) return;
    seen.add(id);
    reminders.push({ id, ...reminder });
  };

  for (const p of serialized) {
    // 1) Original warranty expiring soon — skip if uninterrupted extended coverage continues beyond it
    const hasUninterruptedExtension =
      Boolean(p.extendedWarranty) &&
      !p.hasCoverageGap &&
      p.effectiveWarrantyEndDate &&
      p.warrantyExpiryDate &&
      p.effectiveWarrantyEndDate > p.warrantyExpiryDate;

    if (p.warrantyStatus === 'expiring_soon' && !hasUninterruptedExtension) {
      const base = {
        productId: p._id,
        productName: p.productName,
        date: p.warrantyExpiryDate,
        daysRemaining: p.remainingDays,
        maintenanceId: null,
        coverageType: 'original',
      };
      if (p.remainingDays === 0) {
        addReminder({
          ...base,
          type: 'warranty_expires_today',
          severity: 'urgent',
          title: 'Original warranty expires today',
          message: `The original warranty for ${p.productName} expires today.`,
        });
      } else if (p.remainingDays <= 7) {
        addReminder({
          ...base,
          type: 'warranty_expiring_7_days',
          severity: 'warning',
          title: 'Original warranty expiring this week',
          message: `The original warranty for ${p.productName} expires in ${p.remainingDays} day(s).`,
        });
      } else {
        addReminder({
          ...base,
          type: 'warranty_expiring_30_days',
          severity: 'info',
          title: 'Original warranty expiring soon',
          message: `The original warranty for ${p.productName} expires in ${p.remainingDays} days.`,
        });
      }
    }

    // 2) Extended warranty reminders
    if (p.extendedWarranty) {
      const ext = p.extendedWarranty;
      if (p.extendedWarrantyStatus === 'upcoming' && ext.daysUntilStart <= 30) {
        addReminder({
          type: 'extended_warranty_starting_soon',
          severity: 'info',
          coverageType: 'extended',
          title: 'Extended warranty starting soon',
          message: `Extended warranty (${ext.provider}) for ${p.productName} starts in ${ext.daysUntilStart} day(s).`,
          productId: p._id,
          productName: p.productName,
          date: ext.coverageStartDate,
          daysRemaining: ext.daysUntilStart,
          maintenanceId: null,
        });
      } else if (p.extendedWarrantyStatus === 'expiring_soon') {
        const extBase = {
          productId: p._id,
          productName: p.productName,
          date: ext.coverageEndDate,
          daysRemaining: ext.remainingDays,
          maintenanceId: null,
          coverageType: 'extended',
        };
        if (ext.remainingDays === 0) {
          addReminder({
            ...extBase,
            type: 'extended_warranty_expires_today',
            severity: 'urgent',
            title: 'Extended warranty expires today',
            message: `Extended warranty (${ext.provider}) for ${p.productName} expires today.`,
          });
        } else if (ext.remainingDays <= 7) {
          addReminder({
            ...extBase,
            type: 'extended_warranty_expiring_7_days',
            severity: 'warning',
            title: 'Extended warranty expiring this week',
            message: `Extended warranty (${ext.provider}) for ${p.productName} expires in ${ext.remainingDays} day(s).`,
          });
        } else {
          addReminder({
            ...extBase,
            type: 'extended_warranty_expiring_30_days',
            severity: 'info',
            title: 'Extended warranty expiring soon',
            message: `Extended warranty (${ext.provider}) for ${p.productName} expires in ${ext.remainingDays} days.`,
          });
        }
      }
    }

    // 3) Coverage gap reminders (active gap or upcoming gap starting within 30 days)
    if (p.hasCoverageGap && p.coverageGapStart && p.coverageGapEnd) {
      if (p.overallWarrantyStatus === 'gap') {
        addReminder({
          type: 'warranty_coverage_gap_active',
          severity: 'urgent',
          coverageType: 'gap',
          title: 'Active warranty coverage gap',
          message: `${p.productName} is currently uncovered (${p.coverageGapDays}-day gap) until ${p.nextCoverageStartDate}.`,
          productId: p._id,
          productName: p.productName,
          date: p.coverageGapEnd,
          daysRemaining: diffInDays(today, parseDateOnly(p.nextCoverageStartDate)),
          maintenanceId: null,
        });
      } else {
        const daysUntilGap = diffInDays(today, parseDateOnly(p.coverageGapStart));
        if (daysUntilGap >= 0 && daysUntilGap <= 30) {
          addReminder({
            type: 'warranty_coverage_gap_upcoming',
            severity: 'warning',
            coverageType: 'gap',
            title: 'Upcoming warranty coverage gap',
            message: `${p.productName} will have a ${p.coverageGapDays}-day coverage gap starting ${p.coverageGapStart}.`,
            productId: p._id,
            productName: p.productName,
            date: p.coverageGapStart,
            daysRemaining: daysUntilGap,
            maintenanceId: null,
          });
        }
      }
    }
  }

  for (const item of overdueItems) {
    addReminder({
      type: 'maintenance_overdue',
      severity: 'urgent',
      coverageType: 'maintenance',
      title: 'Maintenance overdue',
      message: `Maintenance for ${item.productName} was due ${Math.abs(item.daysUntil)} day(s) ago.`,
      productId: item.productId,
      productName: item.productName,
      date: item.date,
      daysRemaining: item.daysUntil,
      maintenanceId: item.maintenanceId,
    });
  }
  for (const item of upcomingItems.filter((i) => i.daysUntil <= 7)) {
    addReminder({
      type: 'maintenance_upcoming_7_days',
      severity: 'warning',
      coverageType: 'maintenance',
      title: 'Maintenance coming up',
      message: item.daysUntil === 0
        ? `Maintenance for ${item.productName} is due today.`
        : `Maintenance for ${item.productName} is due in ${item.daysUntil} day(s).`,
      productId: item.productId,
      productName: item.productName,
      date: item.date,
      daysRemaining: item.daysUntil,
      maintenanceId: item.maintenanceId,
    });
  }

  reminders.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || a.date.localeCompare(b.date));

  res.json({
    success: true,
    message: 'Dashboard fetched successfully',
    data: {
      generatedAt: new Date().toISOString(),
      stats: {
        totalProducts: products.length,
        activeWarranties: countByOverall.active,
        expiringWarranties: countByOverall.expiring_soon,
        expiredWarranties: countByOverall.expired,
        productsWithoutWarranty: countByOverall.no_warranty,
        upcomingWarranties: countByOverall.upcoming,
        coverageGapCount,
        productsWithExtendedWarranty: extProducts.length,
        activeExtendedWarranties,
        upcomingExtendedWarranties,
        expiringExtendedWarranties,
        expiredExtendedWarranties,
        totalPurchaseValue,
        totalExtendedWarrantyExpenses,
        totalMaintenanceExpenses,
        overallExpenses,
        upcomingMaintenanceCount: upcomingItems.length,
        overdueMaintenanceCount: overdueItems.length,
        storage: calculateStorageUsage(products),
      },
      charts: { warrantyDistribution, categoryDistribution, monthlyMaintenanceExpenses: months },
      recentProducts,
      upcomingWarrantyExpirations,
      expiredExtendedWarranties: expiredExtendedList,
      upcomingMaintenance,
      overdueMaintenance: overdueItems,
      reminders,
    },
  });
});
