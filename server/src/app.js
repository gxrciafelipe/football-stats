import { existsSync } from 'node:fs';
import { join } from 'node:path';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { createApiRouter } from './routes/index.js';
import { ApiError, errorHandler, notFound } from './middleware/errorHandler.js';
import { createDataProvider } from './providers/index.js';
import { createZoneService } from './services/zoneService.js';
import { createZonesController } from './controllers/zonesController.js';
import { createMetaController } from './controllers/metaController.js';
import { createHealthController } from './controllers/healthController.js';
import { requestContext } from './middleware/requestContext.js';
import { logger as defaultLogger } from './logger.js';
import { config } from './config.js';

/**
 * Application factory: builds a fully configured Express app without starting it.
 *
 * Layers are wired here, from the bottom up (MVC-style separation):
 *   data provider  ->  services (business rules)  ->  controllers (HTTP)  ->  routes
 * The provider is injected (dependency injection), so tests can pass any dataset and
 * production picks one with DATA_PROVIDER.
 *
 * In production the same app also serves the built React client, so the whole
 * product is one Render web service on one URL (no CORS, one deploy).
 *
 * @param {{ provider?: object, clientDir?: string, logger?: object }} [options]
 */
export function createApp({
  provider = createDataProvider({ name: config.dataProvider }),
  clientDir = config.clientDist,
  logger = defaultLogger,
} = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Render runs the app behind one proxy; needed for correct client IPs
  app.use(requestContext(logger)); // request id + one log line per request (FSB-20)
  app.use(helmet());
  app.use(express.json({ limit: '10kb' })); // only small error reports are ever posted

  // Basic abuse protection: 100 API requests per minute per IP address (NFR-8)
  app.use(
    '/api',
    rateLimit({
      windowMs: 60_000,
      limit: 100,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      // Answer in the shared JSON error shape instead of plain text
      handler: (_req, _res, next) =>
        next(new ApiError(429, 'RATE_LIMITED', 'Too many requests. Please wait a minute.')),
    }),
  );

  const zoneService = createZoneService(provider);
  const controllers = {
    health: createHealthController(provider),
    zones: createZonesController(zoneService, provider),
    meta: createMetaController(provider),
  };

  app.use('/api', createApiRouter(controllers));
  app.use('/api', notFound);

  if (clientDir && existsSync(join(clientDir, 'index.html'))) {
    serveClient(app, clientDir);
  }

  app.use(errorHandler);

  return app;
}

/**
 * Serves the React build: static files with long caching for hashed assets,
 * and index.html for every other GET so client-side URLs still load the app.
 */
function serveClient(app, clientDir) {
  app.use(
    '/assets',
    express.static(join(clientDir, 'assets'), {
      immutable: true,
      maxAge: '1y',
      fallthrough: false,
    }),
  );
  app.use(express.static(clientDir, { index: false }));
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    res.sendFile(join(clientDir, 'index.html'));
  });
}
