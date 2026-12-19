export const TOKEN_STORAGE_KEY = 'warrantywise_token';
export const MIN_SUPPORTED_YEAR = 1900;
export const MIN_SUPPORTED_DATE = `${MIN_SUPPORTED_YEAR}-01-01`;

// Must stay in sync with backend/utils/validationUtils.js
export const PRODUCT_CATEGORIES = [
  'Electronics',
  'Home Appliances',
  'Mobile & Accessories',
  'Computers & Laptops',
  'Furniture',
  'Vehicles & Accessories',
  'Kitchen Appliances',
  'Other',
];

export const WARRANTY_STATUSES = {
  ACTIVE: 'active',
  EXPIRING_SOON: 'expiring_soon',
  EXPIRED: 'expired',
  NO_WARRANTY: 'no_warranty',
  UPCOMING: 'upcoming',
  GAP: 'gap',
  NOT_PURCHASED: 'not_purchased',
};

export const WARRANTY_STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'expiring_soon', label: 'Expiring Soon' },
  { value: 'expired', label: 'Expired' },
  { value: 'no_warranty', label: 'No Warranty' },
];

export const OVERALL_STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'expiring_soon', label: 'Expiring Soon' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'gap', label: 'Coverage Gap' },
  { value: 'expired', label: 'Expired' },
  { value: 'no_warranty', label: 'No Warranty' },
];

export const EXTENDED_STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'expiring_soon', label: 'Expiring Soon' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'expired', label: 'Expired' },
  { value: 'not_purchased', label: 'Not Purchased' },
];

export const WARRANTY_STATUS_META = {
  active: { label: 'Active', color: '#16805D', badgeVariant: 'success' },
  expiring_soon: { label: 'Expiring Soon', color: '#B7791F', badgeVariant: 'warning' },
  expired: { label: 'Expired', color: '#DC4545', badgeVariant: 'error' },
  no_warranty: { label: 'No Warranty', color: '#94A3B8', badgeVariant: 'neutral' },
  upcoming: { label: 'Upcoming', color: '#2F6B8F', badgeVariant: 'info' },
  gap: { label: 'Coverage Gap', color: '#C2410C', badgeVariant: 'error' },
  not_purchased: { label: 'Not Purchased', color: '#94A3B8', badgeVariant: 'neutral' },
};

export const PRODUCT_SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name_asc', label: 'Name (A–Z)' },
  { value: 'name_desc', label: 'Name (Z–A)' },
  { value: 'expiry_asc', label: 'Expiry (soonest first)' },
  { value: 'expiry_desc', label: 'Expiry (latest first)' },
];

export const MAINTENANCE_STATUSES = {
  UPCOMING: 'upcoming',
  COMPLETED: 'completed',
};

export const MAX_WARRANTY_MONTHS = 240;
export const EXPIRING_SOON_DAYS = 30;

// Fallback limits matching backend/.env.example (actual limits come from dashboard stats.storage)
export const DEFAULT_MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024;
export const DEFAULT_STORAGE_QUOTA_BYTES = 20 * 1024 * 1024;
export const ALLOWED_DOCUMENT_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];
export const ALLOWED_DOCUMENT_ACCEPT = '.pdf,.jpg,.jpeg,.png';
