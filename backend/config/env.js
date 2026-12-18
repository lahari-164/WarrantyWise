import dotenv from 'dotenv';

dotenv.config();

const errors = [];
const nodeEnv = process.env.NODE_ENV || 'development';

const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
if (!mongoUri) errors.push('MONGO_URI is required');

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || jwtSecret.length < 32) {
  errors.push('JWT_SECRET is required and must be at least 32 characters long');
}

// Reads a positive number from the environment, or uses the fallback
const positiveNumber = (name, fallback) => {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    errors.push(`${name} must be a positive number`);
    return fallback;
  }
  return value;
};

const port = positiveNumber('PORT', 5000);
const maxDocumentSizeMB = positiveNumber('MAX_DOCUMENT_SIZE_MB', 2);
const storageQuotaMB = positiveNumber('USER_STORAGE_QUOTA_MB', 20);

const originsRaw = process.env.FRONTEND_URLS || process.env.FRONTEND_URL;
if (nodeEnv === 'production' && !originsRaw) {
  errors.push('FRONTEND_URLS is required in production');
}
const allowedOrigins = (originsRaw || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

if (errors.length > 0) {
  console.error('Environment configuration error:\n- ' + errors.join('\n- '));
  process.exit(1);
}

const env = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port,
  mongoUri,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  allowedOrigins,
  maxDocumentSizeBytes: Math.round(maxDocumentSizeMB * 1024 * 1024),
  storageQuotaBytes: Math.round(storageQuotaMB * 1024 * 1024),
};

export default env;