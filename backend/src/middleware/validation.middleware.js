import AppError from '../utils/AppError.js';

/**
 * Validates incoming request body/query/params against a Zod schema.
 */
const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse({
    body: req.body,
    query: req.query,
    params: req.params
  });

  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.filter((p) => p !== 'body').join('.') || 'request',
      message: issue.message
    }));

    return next(new AppError('Request validation failed', 400, 'VALIDATION_ERROR', details));
  }

  if (result.data.body !== undefined) {
    req.body = result.data.body;
  }

  return next();
};

export default validate;
