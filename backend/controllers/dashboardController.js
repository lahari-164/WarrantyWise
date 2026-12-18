import Maintenance from '../models/Maintenance.js';
import Product from '../models/Product.js';
import { calculateStorageUsage } from '../services/documentService.js';
import { asyncHandler } from '../utils/appError.js';
import { CATEGORIES, roundMoney } from '../utils/validationUtils.js';
import { diffInDays, formatDateOnly, serializeProduct, todayUTC } from '../utils/warrantyUtils.js';

const SEVERITY_RANK = { urgent: 0, warning: 1, info: 2 };
const WARRANTY_LABELS = {
  active: 'Active',
  expiring_soon: 'Expiring Soon',
  expired: 'Expired',
  no_warranty: 'No Warranty',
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

  // ---------- Product statistics ----------
  const serialized = products.map((p) => serializeProduct(p, today));
  const countByStatus = { active: 0, expiring_soon: 0, expired: 0, no_warranty: 0 };
  serialized.forEach((p) => { countByStatus[p.warrantyStatus] += 1; });
  const totalPurchaseValue = roundMoney(products.reduce((sum, p) => sum + p.purchasePrice, 0));

  // ---------- Maintenance statistics ----------
  const completed = records.filter((r) => r.status === 'completed');
  const totalMaintenanceExpenses = roundMoney(completed.reduce((sum, r) => sum + r.serviceCost, 0));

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
  const warrantyDistribution = Object.keys(countByStatus).map((status) => ({
    name: WARRANTY_LABELS[status],
    status,
    value: countByStatus[status],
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
  const upcomingWarrantyExpirations = serialized
    .filter((p) => p.warrantyStatus === 'expiring_soon')
    .sort((a, b) => a.remainingDays - b.remainingDays);
  const upcomingMaintenance = upcomingItems.filter((i) => i.daysUntil <= 30);

  // ---------- Reminders (generated on the fly, de-duplicated by type + product + date) ----------
  const reminders = [];
  const seen = new Set();
  const addReminder = (reminder) => {
    const id = `${reminder.type}:${reminder.productId}:${reminder.date}`;
    if (seen.has(id)) return;
    seen.add(id);
    reminders.push({ id, ...reminder });
  };

  for (const p of serialized) {
    if (p.warrantyStatus !== 'expiring_soon') continue;
    const base = { productId: p._id, productName: p.productName, date: p.warrantyExpiryDate, daysRemaining: p.remainingDays, maintenanceId: null };
    if (p.remainingDays === 0) {
      addReminder({ ...base, type: 'warranty_expires_today', severity: 'urgent', title: 'Warranty expires today', message: `The warranty for ${p.productName} expires today.` });
    } else if (p.remainingDays <= 7) {
      addReminder({ ...base, type: 'warranty_expiring_7_days', severity: 'warning', title: 'Warranty expiring this week', message: `The warranty for ${p.productName} expires in ${p.remainingDays} day(s).` });
    } else {
      addReminder({ ...base, type: 'warranty_expiring_30_days', severity: 'info', title: 'Warranty expiring soon', message: `The warranty for ${p.productName} expires in ${p.remainingDays} days.` });
    }
  }
  for (const item of overdueItems) {
    addReminder({
      type: 'maintenance_overdue', severity: 'urgent', title: 'Maintenance overdue',
      message: `Maintenance for ${item.productName} was due ${Math.abs(item.daysUntil)} day(s) ago.`,
      productId: item.productId, productName: item.productName, date: item.date,
      daysRemaining: item.daysUntil, maintenanceId: item.maintenanceId,
    });
  }
  for (const item of upcomingItems.filter((i) => i.daysUntil <= 7)) {
    addReminder({
      type: 'maintenance_upcoming_7_days', severity: 'warning', title: 'Maintenance coming up',
      message: item.daysUntil === 0
        ? `Maintenance for ${item.productName} is due today.`
        : `Maintenance for ${item.productName} is due in ${item.daysUntil} day(s).`,
      productId: item.productId, productName: item.productName, date: item.date,
      daysRemaining: item.daysUntil, maintenanceId: item.maintenanceId,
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
        activeWarranties: countByStatus.active,
        expiringWarranties: countByStatus.expiring_soon,
        expiredWarranties: countByStatus.expired,
        productsWithoutWarranty: countByStatus.no_warranty,
        totalPurchaseValue,
        totalMaintenanceExpenses,
        upcomingMaintenanceCount: upcomingItems.length,
        overdueMaintenanceCount: overdueItems.length,
        storage: calculateStorageUsage(products),
      },
      charts: { warrantyDistribution, categoryDistribution, monthlyMaintenanceExpenses: months },
      recentProducts,
      upcomingWarrantyExpirations,
      upcomingMaintenance,
      overdueMaintenance: overdueItems,
      reminders,
    },
  });
});