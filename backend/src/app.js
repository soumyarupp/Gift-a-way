import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import env from './config/env.js';
import logger from './utils/logger.js';
import { sendSuccess } from './utils/response.js';
import { notFoundHandler, errorHandler } from './middleware/error.middleware.js';

import { authRouter, userRouter } from './routes/user.routes.js';
import eventRoutes from './routes/event.routes.js';
import participantRoutes from './routes/participant.routes.js';
import wishlistRoutes from './routes/wishlist.routes.js';
import restrictionRoutes from './routes/restriction.routes.js';
import assignmentRoutes from './routes/assignment.routes.js';
import v1Routes from './v1/v1.routes.js';

const app = express();

app.set('trust proxy', 1);
app.use(helmet());

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || env.corsOrigins.includes('*') || env.corsOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Idempotency-Key']
  })
);

app.use(express.json({ limit: '100kb' }));

if (env.nodeEnv !== 'test') {
  const apiLimiter = rateLimit({
    windowMs: env.rateLimitWindowMs,
    max: env.rateLimitMaxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests from this IP. Please try again later.'
      }
    }
  });
  app.use('/api', apiLimiter);
  app.use('/v1', apiLimiter);
}

app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    logger.info('HTTP request completed', {
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs: Date.now() - start,
      userId: req.user?.userId || null
    });
  });
  next();
});

const healthHandler = (req, res) => {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Gift-a-way backend is healthy',
    data: {
      service: 'gift-a-way-backend',
      status: 'UP',
      environment: env.nodeEnv,
      modes: {
        storage: env.storageMode,
        auth: env.authMode,
        email: env.emailMode
      },
      timestamp: new Date().toISOString()
    }
  });
};

app.get('/health', healthHandler);
app.get('/api/v1/health', healthHandler);

app.use('/v1', v1Routes);

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/users', userRouter);
app.use('/api/v1/events', eventRoutes);
app.use('/api/v1/events/:eventId', participantRoutes);
app.use('/api/v1/events/:eventId', wishlistRoutes);
app.use('/api/v1/events/:eventId', restrictionRoutes);
app.use('/api/v1/events/:eventId', assignmentRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
