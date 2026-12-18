import { AppError } from '../utils/appError.js';

// Runs when no route matched
export const notFound = (req, res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
};

// Central error handler: every error ends up here
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  let statusCode = err.statusCode || 500;
  let message = err.message;

  if (err.name === 'ValidationError' && err.errors) {
    statusCode = 400;
    message = Object.values(err.errors).map((e) => e.message).join('. ');
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid value for ${err.path}`;
  } else if (err.code === 11000) {
    statusCode = 409;
    message = err.keyPattern?.email ? 'An account with this email already exists' : 'Duplicate value';
  } else if (err.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request body is too large';
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON in request body';
  } else if (!err.isOperational) {
    statusCode = 500;
    message = process.env.NODE_ENV === 'production' ? 'Something went wrong. Please try again later.' : err.message;
  }

  if (statusCode >= 500) {
    // Log the message only (never request bodies, passwords or tokens)
    console.error(`[${req.method} ${req.originalUrl}]`, process.env.NODE_ENV === 'production' ? err.message : err.stack);
  }

  res.status(statusCode).json({ success: false, message });
};