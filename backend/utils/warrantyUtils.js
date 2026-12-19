// All warranty maths uses UTC calendar dates (midnight UTC) to avoid timezone bugs.
const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const EXPIRING_SOON_DAYS = 30;
export const WARRANTY_STATUSES = ['active', 'expiring_soon', 'expired', 'no_warranty'];
export const EXTENDED_WARRANTY_STATUSES = ['not_purchased', 'upcoming', 'active', 'expiring_soon', 'expired'];
export const OVERALL_WARRANTY_STATUSES = ['active', 'expiring_soon', 'upcoming', 'gap', 'expired', 'no_warranty'];

// Strict "YYYY-MM-DD" parser. Returns a Date at UTC midnight, or null if invalid.
export const parseDateOnly = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  if (y < 1900 || y > 2100) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  // Round-trip check rejects things like 2026-02-30
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return null;
  }
  return date;
};

export const formatDateOnly = (date) =>
  date ? new Date(date).toISOString().slice(0, 10) : null;

export const todayUTC = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
};

export const addDaysUTC = (date, days) => new Date(date.getTime() + days * MS_PER_DAY);

// Whole days from `from` to `to` (negative if `to` is earlier)
export const diffInDays = (from, to) => Math.round((to.getTime() - from.getTime()) / MS_PER_DAY);

// Adds months but clamps to the last day of the target month (Jan 31 + 1 month = Feb 28/29)
export const addMonthsUTC = (date, months) => {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const day = date.getUTCDate();
  const lastDayOfTargetMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(day, lastDayOfTargetMonth)));
};

// Zero months means "no warranty", so there is no expiry date
export const calculateWarrantyExpiry = (purchaseDate, warrantyDuration) =>
  warrantyDuration === 0 ? null : addMonthsUTC(purchaseDate, warrantyDuration);

// Returns { warrantyStatus, remainingDays } for an original warranty expiry date
export const getWarrantyInfo = (expiryDate, today = todayUTC()) => {
  if (!expiryDate) return { warrantyStatus: 'no_warranty', remainingDays: null };
  const remaining = diffInDays(today, new Date(expiryDate));
  if (remaining < 0) return { warrantyStatus: 'expired', remainingDays: 0 };
  if (remaining <= EXPIRING_SOON_DAYS) return { warrantyStatus: 'expiring_soon', remainingDays: remaining };
  return { warrantyStatus: 'active', remainingDays: remaining };
};

// Returns dynamic status and day counts for an optional extended warranty period
export const getExtendedWarrantyInfo = (extendedWarranty, today = todayUTC()) => {
  if (!extendedWarranty || !extendedWarranty.coverageStartDate || !extendedWarranty.coverageEndDate) {
    return {
      extendedWarrantyStatus: 'not_purchased',
      extendedWarrantyRemainingDays: null,
      daysUntilExtendedStart: null,
    };
  }
  const start = new Date(extendedWarranty.coverageStartDate);
  const end = new Date(extendedWarranty.coverageEndDate);

  if (today < start) {
    return {
      extendedWarrantyStatus: 'upcoming',
      extendedWarrantyRemainingDays: null,
      daysUntilExtendedStart: diffInDays(today, start),
    };
  }
  if (today > end) {
    return {
      extendedWarrantyStatus: 'expired',
      extendedWarrantyRemainingDays: 0,
      daysUntilExtendedStart: null,
    };
  }
  const remaining = diffInDays(today, end);
  return {
    extendedWarrantyStatus: remaining <= EXPIRING_SOON_DAYS ? 'expiring_soon' : 'active',
    extendedWarrantyRemainingDays: remaining,
    daysUntilExtendedStart: null,
  };
};

// Merges inclusive UTC date intervals that touch (adjacent days) or overlap
const mergeIntervals = (intervals) => {
  const sorted = [...intervals].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged = [];
  for (const item of sorted) {
    const last = merged[merged.length - 1];
    if (!last || item.start > addDaysUTC(last.end, 1)) {
      merged.push({ start: item.start, end: item.end });
    } else if (item.end > last.end) {
      last.end = item.end;
    }
  }
  return merged;
};

// Computes overall product coverage across original and extended warranty periods without double-counting
export const getOverallCoverageInfo = (product, today = todayUTC()) => {
  const { warrantyStatus, remainingDays } = getWarrantyInfo(product.warrantyExpiryDate, today);
  const hasOriginal = Boolean(product.warrantyExpiryDate && product.purchaseDate);
  const ext = product.extendedWarranty && product.extendedWarranty.coverageStartDate && product.extendedWarranty.coverageEndDate
    ? product.extendedWarranty
    : null;
  const extInfo = getExtendedWarrantyInfo(ext, today);

  // Products without extended warranty keep exact original behavior
  if (!ext) {
    return {
      ...extInfo,
      overallWarrantyStatus: warrantyStatus,
      effectiveWarrantyEndDate: formatDateOnly(product.warrantyExpiryDate),
      overallRemainingDays: remainingDays,
      coverageType: hasOriginal ? 'original_only' : 'none',
      hasCoverageGap: false,
      coverageGapStart: null,
      coverageGapEnd: null,
      coverageGapDays: null,
      nextCoverageStartDate: null,
    };
  }

  const extStart = new Date(ext.coverageStartDate);
  const extEnd = new Date(ext.coverageEndDate);

  // Extended warranty only (product purchased with 0 months original warranty)
  if (!hasOriginal) {
    return {
      ...extInfo,
      overallWarrantyStatus: extInfo.extendedWarrantyStatus,
      effectiveWarrantyEndDate: formatDateOnly(extEnd),
      overallRemainingDays: extInfo.extendedWarrantyRemainingDays,
      coverageType: 'extended_only',
      hasCoverageGap: false,
      coverageGapStart: null,
      coverageGapEnd: null,
      coverageGapDays: null,
      nextCoverageStartDate: today < extStart ? formatDateOnly(extStart) : null,
    };
  }

  // Both original and extended warranty exist — merge touching/overlapping periods
  const origStart = new Date(product.purchaseDate);
  const origEnd = new Date(product.warrantyExpiryDate);
  const merged = mergeIntervals([
    { start: origStart, end: origEnd },
    { start: extStart, end: extEnd },
  ]);

  if (merged.length === 1) {
    // Uninterrupted coverage (continuous back-to-back or overlapping)
    const { start, end } = merged[0];
    const isOverlapping = origStart <= extEnd && extStart <= origEnd;
    let overallWarrantyStatus;
    let overallRemainingDays = null;

    if (today < start) {
      overallWarrantyStatus = 'upcoming';
    } else if (today > end) {
      overallWarrantyStatus = 'expired';
      overallRemainingDays = 0;
    } else {
      overallRemainingDays = diffInDays(today, end);
      overallWarrantyStatus = overallRemainingDays <= EXPIRING_SOON_DAYS ? 'expiring_soon' : 'active';
    }

    return {
      ...extInfo,
      overallWarrantyStatus,
      effectiveWarrantyEndDate: formatDateOnly(end),
      overallRemainingDays,
      coverageType: isOverlapping ? 'overlapping' : 'continuous',
      hasCoverageGap: false,
      coverageGapStart: null,
      coverageGapEnd: null,
      coverageGapDays: null,
      nextCoverageStartDate: today < start ? formatDateOnly(start) : null,
    };
  }

  // Coverage gap exists between merged[0] and merged[1]
  const [first, second] = merged;
  const gapStart = addDaysUTC(first.end, 1);
  const gapEnd = addDaysUTC(second.start, -1);
  const coverageGapDays = diffInDays(gapStart, gapEnd) + 1;

  let overallWarrantyStatus;
  let overallRemainingDays = null;
  let effectiveEnd = second.end;
  let nextCoverageStartDate = null;

  if (today < first.start) {
    overallWarrantyStatus = 'upcoming';
    effectiveEnd = first.end;
    nextCoverageStartDate = formatDateOnly(first.start);
  } else if (today <= first.end) {
    // Currently in first period: uninterrupted coverage ends at first.end (do NOT cross gap)
    overallRemainingDays = diffInDays(today, first.end);
    overallWarrantyStatus = overallRemainingDays <= EXPIRING_SOON_DAYS ? 'expiring_soon' : 'active';
    effectiveEnd = first.end;
  } else if (today < second.start) {
    // Currently inside the gap: product is NOT covered right now
    overallWarrantyStatus = 'gap';
    overallRemainingDays = 0;
    effectiveEnd = second.end;
    nextCoverageStartDate = formatDateOnly(second.start);
  } else if (today <= second.end) {
    overallRemainingDays = diffInDays(today, second.end);
    overallWarrantyStatus = overallRemainingDays <= EXPIRING_SOON_DAYS ? 'expiring_soon' : 'active';
    effectiveEnd = second.end;
  } else {
    overallWarrantyStatus = 'expired';
    overallRemainingDays = 0;
    effectiveEnd = second.end;
  }

  return {
    ...extInfo,
    overallWarrantyStatus,
    effectiveWarrantyEndDate: formatDateOnly(effectiveEnd),
    overallRemainingDays,
    coverageType: 'gap',
    hasCoverageGap: true,
    coverageGapStart: formatDateOnly(gapStart),
    coverageGapEnd: formatDateOnly(gapEnd),
    coverageGapDays,
    nextCoverageStartDate,
  };
};

// Translates an original warranty status into a MongoDB condition (same rules as getWarrantyInfo)
export const warrantyStatusFilter = (status, today = todayUTC()) => {
  const soonEnd = addDaysUTC(today, EXPIRING_SOON_DAYS);
  switch (status) {
    case 'no_warranty': return { warrantyExpiryDate: null };
    case 'expired': return { warrantyExpiryDate: { $lt: today } };
    case 'expiring_soon': return { warrantyExpiryDate: { $gte: today, $lte: soonEnd } };
    case 'active': return { warrantyExpiryDate: { $gt: soonEnd } };
    default: return null;
  }
};

export const serializeDocument = (doc) =>
  doc && doc.fileId
    ? {
        fileId: String(doc.fileId),
        fileName: doc.fileName,
        contentType: doc.contentType,
        size: doc.size,
        uploadedAt: doc.uploadedAt,
      }
    : null;

export const serializeExtendedWarranty = (ext, today = todayUTC()) => {
  if (!ext || !ext.coverageStartDate || !ext.coverageEndDate) return null;
  const info = getExtendedWarrantyInfo(ext, today);
  return {
    provider: ext.provider,
    planName: ext.planName || '',
    purchaseDate: formatDateOnly(ext.purchaseDate),
    cost: ext.cost,
    coverageStartDate: formatDateOnly(ext.coverageStartDate),
    coverageEndDate: formatDateOnly(ext.coverageEndDate),
    policyNumber: ext.policyNumber || '',
    notes: ext.notes || '',
    document: serializeDocument(ext.document),
    status: info.extendedWarrantyStatus,
    remainingDays: info.extendedWarrantyRemainingDays,
    daysUntilStart: info.daysUntilExtendedStart,
  };
};

// Converts a product (Mongoose doc or lean object) into the API response shape
export const serializeProduct = (product, today = todayUTC()) => {
  const p = typeof product.toObject === 'function' ? product.toObject() : product;
  const { warrantyStatus, remainingDays } = getWarrantyInfo(p.warrantyExpiryDate, today);
  const coverage = getOverallCoverageInfo(p, today);
  const extendedWarranty = serializeExtendedWarranty(p.extendedWarranty, today);

  return {
    _id: String(p._id),
    userId: String(p.userId),
    productName: p.productName,
    brand: p.brand,
    category: p.category,
    modelNumber: p.modelNumber || '',
    serialNumber: p.serialNumber || '',
    purchaseDate: formatDateOnly(p.purchaseDate),
    purchasePrice: p.purchasePrice,
    warrantyDuration: p.warrantyDuration,
    warrantyExpiryDate: formatDateOnly(p.warrantyExpiryDate),
    warrantyStatus,
    remainingDays,
    extendedWarranty,
    extendedWarrantyStatus: coverage.extendedWarrantyStatus,
    overallWarrantyStatus: coverage.overallWarrantyStatus,
    effectiveWarrantyEndDate: coverage.effectiveWarrantyEndDate,
    overallRemainingDays: coverage.overallRemainingDays,
    coverageType: coverage.coverageType,
    hasCoverageGap: coverage.hasCoverageGap,
    coverageGapStart: coverage.coverageGapStart,
    coverageGapEnd: coverage.coverageGapEnd,
    coverageGapDays: coverage.coverageGapDays,
    nextCoverageStartDate: coverage.nextCoverageStartDate,
    invoiceDocument: serializeDocument(p.invoiceDocument),
    warrantyDocument: serializeDocument(p.warrantyDocument),
    notes: p.notes || '',
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
};
