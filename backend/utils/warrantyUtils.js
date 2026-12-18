// All warranty maths uses UTC calendar dates (midnight UTC) to avoid timezone bugs.
const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const EXPIRING_SOON_DAYS = 30;
export const WARRANTY_STATUSES = ['active', 'expiring_soon', 'expired', 'no_warranty'];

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

// Returns { warrantyStatus, remainingDays } for a given expiry date
export const getWarrantyInfo = (expiryDate, today = todayUTC()) => {
  if (!expiryDate) return { warrantyStatus: 'no_warranty', remainingDays: null };
  const remaining = diffInDays(today, new Date(expiryDate));
  if (remaining < 0) return { warrantyStatus: 'expired', remainingDays: 0 };
  if (remaining <= EXPIRING_SOON_DAYS) return { warrantyStatus: 'expiring_soon', remainingDays: remaining };
  return { warrantyStatus: 'active', remainingDays: remaining };
};

// Translates a status into a MongoDB condition (same rules as getWarrantyInfo)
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

// Converts a product (Mongoose doc or lean object) into the API response shape
export const serializeProduct = (product, today = todayUTC()) => {
  const p = typeof product.toObject === 'function' ? product.toObject() : product;
  const { warrantyStatus, remainingDays } = getWarrantyInfo(p.warrantyExpiryDate, today);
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
    invoiceDocument: serializeDocument(p.invoiceDocument),
    warrantyDocument: serializeDocument(p.warrantyDocument),
    notes: p.notes || '',
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
};