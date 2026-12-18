import rateLimit from 'express-rate-limit';
import env from '../config/env.js';

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes

const createLimiter = (limit, message) =>
  rateLimit({
    windowMs: WINDOW_MS,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, message },
  });

// Strict in production, relaxed in development so Postman testing is not blocked
export const authLimiter = createLimiter(
  env.isProduction ? 20 : 200,
  'Too many attempts. Please try again in 15 minutes.'
);
export const uploadLimiter = createLimiter(
  env.isProduction ? 30 : 200,
  'Too many upload requests. Please try again in 15 minutes.'
);