/**
 * Structured JSON logger suitable for Amazon CloudWatch Logs.
 * Automatically redacts sensitive fields (tokens, passwords, assignment mappings).
 */
const SENSITIVE_KEYS = new Set([
  'password',
  'accessToken',
  'idToken',
  'refreshToken',
  'authorization',
  'token',
  'secret',
  'assignments',
  'fullMapping',
  'recipientId'
]);

const LOG_LEVELS = {
  error: 0,
  warn: 1,
  info: 2,
  debug: 3
};

const getCurrentLevel = () => {
  const configured = (process.env.LOG_LEVEL || 'info').toLowerCase();
  return LOG_LEVELS[configured] !== undefined ? LOG_LEVELS[configured] : LOG_LEVELS.info;
};

const redact = (value, depth = 0) => {
  if (depth > 5 || value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => redact(item, depth + 1));
  }

  if (typeof value === 'object') {
    if (value instanceof Error) {
      return {
        name: value.name,
        message: value.message,
        stack: process.env.NODE_ENV === 'production' ? undefined : value.stack
      };
    }

    const sanitized = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_KEYS.has(key)) {
        sanitized[key] = '[REDACTED]';
      } else {
        sanitized[key] = redact(val, depth + 1);
      }
    }
    return sanitized;
  }

  return value;
};

const emit = (level, message, meta = {}) => {
  if (LOG_LEVELS[level] > getCurrentLevel()) {
    return;
  }

  if (process.env.NODE_ENV === 'test' && process.env.ENABLE_TEST_LOGS !== 'true') {
    return;
  }

  const entry = {
    timestamp: new Date().toISOString(),
    level: level.toUpperCase(),
    service: 'gift-a-way-backend',
    message,
    ...redact(meta)
  };

  const serialized = JSON.stringify(entry);
  if (level === 'error') {
    console.error(serialized);
  } else if (level === 'warn') {
    console.warn(serialized);
  } else {
    console.log(serialized);
  }
};

const logger = {
  error: (message, meta) => emit('error', message, meta),
  warn: (message, meta) => emit('warn', message, meta),
  info: (message, meta) => emit('info', message, meta),
  debug: (message, meta) => emit('debug', message, meta)
};

export default logger;
