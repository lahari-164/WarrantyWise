import { MIN_SUPPORTED_YEAR } from './constants';

const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const DATE_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatINR(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return '₹0';
  return INR_FORMATTER.format(numeric);
}

// Parses "YYYY-MM-DD" at UTC midnight so local timezones never shift the date by +/- 1 day
export function parseDateOnlyUTC(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  if (y < MIN_SUPPORTED_YEAR) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return null;
  }
  return date;
}

export function formatDateOnly(value, fallback = '—') {
  if (!value) return fallback;
  const dateOnly = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? parseDateOnlyUTC(value)
    : new Date(value);
  if (!dateOnly || Number.isNaN(dateOnly.getTime())) return fallback;
  return DATE_FORMATTER.format(dateOnly);
}

export function todayDateOnlyUTC() {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Matches backend/utils/warrantyUtils.js month-end clamping (e.g. Jan 31 + 1 mo = Feb 28/29)
export function previewWarrantyExpiry(purchaseDateStr, durationMonths) {
  if (durationMonths === '' || durationMonths === null || durationMonths === undefined) {
    return null;
  }
  const months = Number(durationMonths);
  if (!Number.isInteger(months) || months < 0) return null;
  if (months === 0) return { isNoWarranty: true, dateStr: null };

  const start = parseDateOnlyUTC(purchaseDateStr);
  if (!start) return null;

  const year = start.getUTCFullYear();
  const month = start.getUTCMonth() + months;
  const day = start.getUTCDate();
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const expiry = new Date(Date.UTC(year, month, Math.min(day, lastDay)));

  return {
    isNoWarranty: false,
    dateStr: expiry.toISOString().slice(0, 10),
  };
}

export function addDaysToDateOnly(dateStr, days) {
  const date = parseDateOnlyUTC(dateStr);
  if (!date) return '';
  const next = new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
  return next.toISOString().slice(0, 10);
}

export function formatRemainingDays(status, remainingDays, daysUntilStart = null) {
  if (status === 'no_warranty' || status === 'not_purchased') return '—';
  if (status === 'expired') return 'Expired';
  if (status === 'gap') return 'Uncovered';
  if (status === 'upcoming') {
    if (daysUntilStart === 0) return 'Starts today';
    if (daysUntilStart === 1) return 'Starts in 1 day';
    if (typeof daysUntilStart === 'number' && daysUntilStart > 1) {
      return `Starts in ${daysUntilStart} days`;
    }
    return 'Upcoming';
  }
  if (remainingDays === 0) return 'Expires today';
  if (remainingDays === 1) return '1 day left';
  if (typeof remainingDays === 'number' && remainingDays > 1) {
    return `${remainingDays} days left`;
  }
  return '—';
}

export function formatFileSize(bytes) {
  const size = Number(bytes);
  if (!Number.isFinite(size) || size <= 0) return '0 B';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDaysUntil(days) {
  if (typeof days !== 'number') return '—';
  if (days < 0) {
    const abs = Math.abs(days);
    return abs === 1 ? '1 day overdue' : `${abs} days overdue`;
  }
  if (days === 0) return 'Due today';
  if (days === 1) return 'In 1 day';
  return `In ${days} days`;
}
