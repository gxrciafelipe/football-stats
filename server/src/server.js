import { createApp } from './app.js';
import { config } from './config.js';
import { logger } from './logger.js';

// Entry point: build the app, start listening, and shut down cleanly.
const app = createApp();

const server = app.listen(config.port, () => {
  logger.info('server started', {
    url: `http://localhost:${config.port}`,
    environment: config.env,
    version: config.version,
    commit: config.commit,
  });
});

// Render sends SIGTERM before replacing an instance: finish in-flight requests, then exit.
function shutdown(signal) {
  logger.info('shutting down', { signal });
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref(); // do not hang forever
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Last-resort logging, so a crash leaves a trace in Render's logs
process.on('unhandledRejection', (reason) => {
  logger.error('unhandled promise rejection', { err: reason });
});
process.on('uncaughtException', (err) => {
  logger.error('uncaught exception', { err });
  process.exit(1);
});
