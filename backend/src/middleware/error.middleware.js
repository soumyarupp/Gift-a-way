import AppError from '../utils/AppError.js';
import { sendError } from '../utils/response.js';
import logger from '../utils/logger.js';

export const notFoundHandler = (req, res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'ROUTE_NOT_FOUND'));
};

export const errorHandler = (err, req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let errorCode = err.errorCode || 'INTERNAL_ERROR';
  let message = err.message || 'An unexpected error occurred';
  let details = err.details || null;

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    errorCode = 'INVALID_JSON';
    message = 'Malformed JSON request body';
  }

  if (!err.isOperational && statusCode === 500) {
    logger.error('Unhandled server error', {
      path: req.originalUrl,
      method: req.method,
      error: err
    });
    if (process.env.NODE_ENV === 'production') {
      message = 'Internal server error';
      details = null;
    }
  } else {
    logger.warn('Operational API error', {
      path: req.originalUrl,
      method: req.method,
      statusCode,
      errorCode,
      message
    });
  }

  return sendError(res, {
    statusCode,
    message,
    errorCode,
    details
  });
};
