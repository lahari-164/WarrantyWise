import { AppError } from './appError.js';
import { parseDateOnly } from './warrantyUtils.js';

export const CATEGORIES = [
  'Electronics',
  'Home Appliances',
  'Mobile & Accessories',
  'Computers & Laptops',
  'Furniture',
  'Vehicles & Accessories',
  'Kitchen Appliances',
  'Other',
];
export const DOCUMENT_TYPES = ['invoice', 'warranty', 'extended-warranty'];
export const MAINTENANCE_STATUSES = ['upcoming', 'completed'];
export const MAX_WARRANTY_MONTHS = 240;

export const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Returns req.body only if it is a JSON object
export const getBody = (req) => {
  if (!isPlainObject(req.body)) throw new AppError('Request body must be a JSON object', 400);
  return req.body;
};

export const isValidObjectId = (id) => typeof id === 'string' && /^[0-9a-fA-F]{24}$/.test(id);

export const requireObjectId = (id, label = 'ID') => {
  if (!isValidObjectId(id)) throw new AppError(`Invalid ${label}`, 400);
  return id;
};

// Escapes regex special characters so search text is treated as plain text
export const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const cleanString = (value, label, { required = false, min = 0, max = 100 } = {}) => {
  if (value === undefined || value === null) {
    if (required) throw new AppError(`${label} is required`, 400);
    return '';
  }
  if (typeof value !== 'string') throw new AppError(`${label} must be text`, 400);
  const text = value.trim();
  if (required && text.length === 0) throw new AppError(`${label} is required`, 400);
  if (text.length > 0 && text.length < min) {
    throw new AppError(`${label} must be at least ${min} characters`, 400);
  }
  if (text.length > max) throw new AppError(`${label} must be at most ${max} characters`, 400);
  return text;
};

export const validateEmail = (value) => {
  if (typeof value !== 'string') throw new AppError('Email is required', 400);
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError('Please provide a valid email address', 400);
  }
  return email;
};

// Min 8 chars, max 72 BYTES (bcrypt limit), at least one letter and one number
export const validatePassword = (password, label = 'Password') => {
  if (typeof password !== 'string') throw new AppError(`${label} is required`, 400);
  if (password.length < 8) throw new AppError(`${label} must be at least 8 characters long`, 400);
  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw new AppError(`${label} must be at most 72 bytes long`, 400);
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new AppError(`${label} must contain at least one letter and one number`, 400);
  }
  return password;
};

export const parseDateField = (value, label) => {
  const date = parseDateOnly(value);
  if (!date) throw new AppError(`${label} must be a valid date in YYYY-MM-DD format`, 400);
  return date;
};

export const roundMoney = (n) => Math.round(n * 100) / 100;

export const parseNonNegativeNumber = (value, label, { max = 1_000_000_000 } = {}) => {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > max) {
    throw new AppError(`${label} must be a number between 0 and ${max}`, 400);
  }
  return roundMoney(n);
};

export const parseNonNegativeInteger = (value, label, { max }) => {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (!Number.isInteger(n) || n < 0 || n > max) {
    throw new AppError(`${label} must be a whole number between 0 and ${max}`, 400);
  }
  return n;
};

// Query-string values must be single strings (blocks ?category[$ne]=x style injection)
export const queryString = (value, label, max = 100) => {
  if (value === undefined || value === '') return undefined;
  if (typeof value !== 'string') throw new AppError(`${label} must be a single text value`, 400);
  const text = value.trim();
  if (text.length > max) throw new AppError(`${label} is too long`, 400);
  return text || undefined;
};