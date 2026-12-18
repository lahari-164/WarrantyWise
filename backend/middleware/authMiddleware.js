import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import User from '../models/User.js';
import { AppError, asyncHandler } from '../utils/appError.js';
import { isValidObjectId } from '../utils/validationUtils.js';

// Verifies "Authorization: Bearer <token>" and attaches the user to req.user
export const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new AppError('Not authorized. Please log in.', 401);
  }
  const token = header.slice(7).trim();

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch (err) {
    throw new AppError(
      err.name === 'TokenExpiredError' ? 'Session expired. Please log in again.' : 'Invalid token. Please log in again.',
      401
    );
  }
  if (!isValidObjectId(decoded.id)) throw new AppError('Invalid token. Please log in again.', 401);

  const user = await User.findById(decoded.id).select('name email createdAt updatedAt');
  if (!user) throw new AppError('The account for this token no longer exists.', 401);

  req.user = user; // req.user._id is the ONLY source of userId in this app
  next();
});