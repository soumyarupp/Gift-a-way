import app from './app.js';
import env from './config/env.js';
import logger from './utils/logger.js';

const server = app.listen(env.port, () => {
  logger.info(`Gift-a-way local Express server listening on port ${env.port}`, {
    port: env.port,
    storageMode: env.storageMode,
    authMode: env.authMode,
    emailMode: env.emailMode
  });
});

process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    process.exit(0);
  });
});

export default server;
