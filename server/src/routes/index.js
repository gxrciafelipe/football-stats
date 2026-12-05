import { Router } from 'express';
import { reportClientError } from '../controllers/clientErrorsController.js';

/**
 * Builds the /api router. Routes only map URLs to controllers;
 * request parsing and responses live in controllers, business rules in services.
 *
 * @param {{ health: object, zones: object, meta: object }} controllers
 */
export function createApiRouter({ health, zones, meta }) {
  const router = Router();
  router.get('/health', health.getHealth);
  router.get('/metrics', meta.getMetrics);
  router.get('/teams', meta.getTeams);
  router.get('/filters', meta.getFilters);
  router.get('/zones', zones.getZones);
  router.get('/zones/:zoneId/players', zones.getZonePlayers);
  router.post('/client-errors', reportClientError);
  return router;
}
