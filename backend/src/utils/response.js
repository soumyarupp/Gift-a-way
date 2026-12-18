/**
 * Standardized API response helpers so every endpoint returns a consistent JSON envelope.
 */
export const sendSuccess = (res, { statusCode = 200, message = 'Success', data = null, meta = null } = {}) => {
  const payload = {
    success: true,
    message
  };

  if (data !== null && data !== undefined) {
    payload.data = data;
  }

  if (meta !== null && meta !== undefined) {
    payload.meta = meta;
  }

  return res.status(statusCode).json(payload);
};

export const sendError = (
  res,
  { statusCode = 500, message = 'Internal server error', errorCode = 'INTERNAL_ERROR', details = null } = {}
) => {
  const payload = {
    success: false,
    error: {
      code: errorCode,
      message
    }
  };

  if (details !== null && details !== undefined) {
    payload.error.details = details;
  }

  return res.status(statusCode).json(payload);
};
