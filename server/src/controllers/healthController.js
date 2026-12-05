import { config } from '../config.js';
import { logger } from '../logger.js';

/**
 * GET /api/health: used by Render's health check, the smoke test, the deploy check
 * workflow and uptime monitors.
 *
 * Besides "the process is up", it checks that the data provider answers, and reports
 * which commit is running (Render sets RENDER_GIT_COMMIT), so a workflow can confirm that
 * a new deploy is live. If the data check fails it answers 503 "degraded", which makes
 * Render keep the previous version running instead of switching to a broken one.
 */
export function createHealthController(provider) {
  return {
    getHealth(_req, res) {
      const body = {
        status: 'ok',
        version: config.version,
        commit: config.commit,
        environment: config.env,
        uptimeSeconds: Math.round(process.uptime()),
      };

      try {
        const rounds = provider.getRoundRange();
        body.data = {
          ...provider.describe(),
          teams: provider.getTeams().length,
          events: provider.getEvents().length,
          rounds,
        };
        if (provider.stats) body.cache = { ...provider.stats, entries: provider.cache.size };
      } catch (err) {
        logger.error('health check: data provider failed', { err });
        body.status = 'degraded';
        body.data = { error: 'Data provider unavailable' };
        return res.status(503).json(body);
      }

      return res.json(body);
    },
  };
}
